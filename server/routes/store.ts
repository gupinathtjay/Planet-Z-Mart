import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../database/db';
import { publicWriteRateLimiter } from '../middleware/auth';

export const storeRouter = Router();

storeRouter.get('/bootstrap', (_req, res) => {
  const snapshot = db.read();
  res.json({
    settings: snapshot.storeSettings,
    categories: [...snapshot.categories].sort((a, b) => a.sortOrder - b.sortOrder),
    promotions: snapshot.promotions.filter((p) => p.isActive),
    testimonials: snapshot.reviews.filter((r) => r.productId === null),
  });
});

storeRouter.post('/validate-promo', (req, res) => {
  const code = String(req.body?.code ?? '').trim().toUpperCase();
  if (!code) {
    res.status(400).json({ error: 'Please enter a promo code.' });
    return;
  }
  const promo = db
    .read()
    .promotions.find(
      (p) => p.isActive && p.discountCode.toUpperCase() === code && p.discountPercent > 0
    );
  if (!promo) {
    res.status(404).json({ error: 'Promo code is invalid or expired.' });
    return;
  }
  res.json({
    code: promo.discountCode,
    discountPercent: promo.discountPercent,
    title: promo.title,
  });
});

storeRouter.post('/newsletter', publicWriteRateLimiter, (req, res) => {
  const email = String(req.body?.email ?? '').trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const existing = db.read().newsletterSubscribers.find((s) => s.email === email);
  if (existing) {
    res.json({ message: 'You are already subscribed to Planet Z Mart updates.' });
    return;
  }

  db.update((draft) => {
    draft.newsletterSubscribers.unshift({
      id: `sub-${crypto.randomUUID()}`,
      email,
      createdAt: new Date().toISOString(),
    });
  });

  res.status(201).json({
    message: 'Thank you for subscribing to Planet Z Mart updates.',
  });
});

storeRouter.post('/contact', publicWriteRateLimiter, (req, res) => {
  const { name, email, subject, message, productId, productName } = req.body ?? {};
  const cleanName = String(name ?? '').trim().slice(0, 100);
  const cleanEmail = String(email ?? '').trim().toLowerCase().slice(0, 160);
  const cleanSubject = String(subject ?? 'Store Inquiry').trim().slice(0, 140);
  const cleanMessage = String(message ?? '').trim().slice(0, 3000);

  if (cleanName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanMessage.length < 5) {
    res.status(400).json({ error: 'Please fill in your name, valid email, and message.' });
    return;
  }

  db.update((draft) => {
    draft.contactMessages.unshift({
      id: `msg-${crypto.randomUUID()}`,
      name: cleanName,
      email: cleanEmail,
      subject: cleanSubject,
      message: cleanMessage,
      productId: productId ? String(productId).trim().slice(0, 80) : null,
      productName: productName ? String(productName).trim().slice(0, 160) : null,
      status: 'new',
      createdAt: new Date().toISOString(),
    });
  });

  res.status(201).json({ message: 'Your message has been received by our support team.' });
});
