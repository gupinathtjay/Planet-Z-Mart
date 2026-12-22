import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { db } from '../database/db';
import type { UserRecord } from '../database/schema';
import {
  authRateLimiter,
  requireAuth,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth';
import type { Address, User } from '../../src/types/store';

export const authRouter = Router();

function sanitizeUser(user: UserRecord): User {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    isActive: user.isActive,
    wishlistProductIds: user.wishlistProductIds,
    createdAt: user.createdAt,
  };
}

authRouter.post('/register', authRateLimiter, (req, res) => {
  const { name, email, phone, password } = req.body ?? {};
  const cleanName = String(name ?? '').trim().slice(0, 100);
  const cleanEmail = String(email ?? '').trim().toLowerCase().slice(0, 160);
  const cleanPhone = String(phone ?? '').trim().slice(0, 32);
  const rawPassword = String(password ?? '');

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (rawPassword.length < 6 || rawPassword.length > 128) {
    res.status(400).json({ error: 'Password must be between 6 and 128 characters long.' });
    return;
  }

  const existing = db.read().users.find((u) => u.email === cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const newUser: UserRecord = {
    id: `user-${crypto.randomUUID()}`,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone,
    passwordHash: bcrypt.hashSync(rawPassword, 10),
    role: 'customer',
    isActive: true,
    wishlistProductIds: [],
    createdAt: new Date().toISOString(),
  };

  db.update((draft) => {
    draft.users.push(newUser);
  });

  const token = signAuthToken({ userId: newUser.id, role: newUser.role });
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

authRouter.post('/login', authRateLimiter, (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = String(email ?? '').trim().toLowerCase();
  const rawPassword = String(password ?? '');

  if (!cleanEmail || !rawPassword) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const user = db.read().users.find((u) => u.email === cleanEmail);
  if (!user || !bcrypt.compareSync(rawPassword, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({ error: 'This account has been deactivated. Contact support.' });
    return;
  }

  const token = signAuthToken({ userId: user.id, role: user.role });
  res.json({ token, user: sanitizeUser(user) });
});

authRouter.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const snapshot = db.read();
  const user = snapshot.users.find((u) => u.id === req.authUser!.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  const addresses = snapshot.addresses.filter((a) => a.userId === user.id);
  res.json({ user: sanitizeUser(user), addresses });
});

authRouter.put('/profile', requireAuth, (req: AuthenticatedRequest, res) => {
  const { name, phone, currentPassword, newPassword } = req.body ?? {};
  const cleanName = String(name ?? '').trim().slice(0, 100);
  const cleanPhone = String(phone ?? '').trim().slice(0, 32);

  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Name must be at least 2 characters.' });
    return;
  }

  let updatedUser: UserRecord | null = null;
  try {
    db.update((draft) => {
      const user = draft.users.find((u) => u.id === req.authUser!.id);
      if (!user) throw new Error('User not found.');
      if (newPassword) {
        if (!currentPassword || !bcrypt.compareSync(String(currentPassword), user.passwordHash)) {
          throw new Error('Current password is incorrect.');
        }
        const nextPw = String(newPassword);
        if (nextPw.length < 6 || nextPw.length > 128) {
          throw new Error('New password must be between 6 and 128 characters.');
        }
        user.passwordHash = bcrypt.hashSync(nextPw, 10);
      }
      user.name = cleanName;
      user.phone = cleanPhone;
      updatedUser = user;
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  res.json({ user: sanitizeUser(updatedUser!) });
});

authRouter.post('/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
  const { productId } = req.params;
  const product = db.read().products.find((p) => p.id === productId);
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  let wishlist: string[] = [];
  db.update((draft) => {
    const user = draft.users.find((u) => u.id === req.authUser!.id);
    if (!user) return;
    if (user.wishlistProductIds.includes(productId)) {
      user.wishlistProductIds = user.wishlistProductIds.filter((id) => id !== productId);
    } else {
      user.wishlistProductIds.push(productId);
    }
    wishlist = [...user.wishlistProductIds];
  });

  res.json({ wishlistProductIds: wishlist });
});

authRouter.post('/addresses', requireAuth, (req: AuthenticatedRequest, res) => {
  const { label, recipientName, phone, streetAddress, city, postalCode, isDefault } =
    req.body ?? {};
  if (!recipientName || !phone || !streetAddress || !city) {
    res.status(400).json({ error: 'Recipient name, phone, street address, and city are required.' });
    return;
  }

  const existingCount = db
    .read()
    .addresses.filter((a) => a.userId === req.authUser!.id).length;
  if (existingCount >= 15) {
    res.status(400).json({ error: 'Maximum of 15 saved delivery addresses reached.' });
    return;
  }

  const newAddress: Address = {
    id: `addr-${crypto.randomUUID()}`,
    userId: req.authUser!.id,
    label: String(label ?? 'Delivery Address').trim().slice(0, 60),
    recipientName: String(recipientName).trim().slice(0, 100),
    phone: String(phone).trim().slice(0, 32),
    streetAddress: String(streetAddress).trim().slice(0, 240),
    city: String(city).trim().slice(0, 60),
    postalCode: String(postalCode ?? '').trim().slice(0, 20),
    isDefault: Boolean(isDefault),
  };

  db.update((draft) => {
    if (newAddress.isDefault) {
      for (const addr of draft.addresses) {
        if (addr.userId === req.authUser!.id) addr.isDefault = false;
      }
    }
    draft.addresses.push(newAddress);
  });

  const addresses = db.read().addresses.filter((a) => a.userId === req.authUser!.id);
  res.status(201).json({ address: newAddress, addresses });
});

authRouter.delete('/addresses/:id', requireAuth, (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  db.update((draft) => {
    draft.addresses = draft.addresses.filter(
      (a) => !(a.id === id && a.userId === req.authUser!.id)
    );
  });
  const addresses = db.read().addresses.filter((a) => a.userId === req.authUser!.id);
  res.json({ addresses });
});
