import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { db } from '../database/db';
import { requireAdmin } from '../middleware/auth';
import {
  ExtractorHttpError,
  extractProductFromScreenshots,
  extractProductFromUrl,
} from '../services/productExtractor';
import { sanitizeHref, sanitizeImageUrl } from '../../src/utils/commerce';
import { hasValidImageSignature } from '../utils/fileValidation';
import type { AdminAnalytics, OrderStatus, PaymentMethodId } from '../../src/types/store';

export const adminRouter = Router();

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const screenshotStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.png';
    cb(null, `pzm-ss-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const uploadScreenshots = multer({
  storage: screenshotStorage,
  limits: { fileSize: 8 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP screenshots up to 8MB each are allowed.'));
    }
  },
});

adminRouter.use(requireAdmin);

adminRouter.get('/analytics', (_req, res) => {
  const snapshot = db.read();
  const nonCancelledOrders = snapshot.orders.filter((o) => o.orderStatus !== 'cancelled');
  const totalRevenue = nonCancelledOrders.reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrders = snapshot.orders.filter(
    (o) => o.orderStatus === 'pending' || o.orderStatus === 'confirmed'
  ).length;
  const totalCustomers = snapshot.users.filter((u) => u.role === 'customer').length;
  const lowStockProducts = snapshot.products.filter((p) => p.stock <= 5);
  const bestSellingProducts = [...snapshot.products]
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, 5);

  const monthMap = new Map<string, { revenue: number; orders: number }>();
  const chronologicalOrders = [...nonCancelledOrders].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  for (const order of chronologicalOrders) {
    const dt = new Date(order.createdAt);
    const label = dt.toLocaleString('en-US', { month: 'short', year: 'numeric' });
    const prev = monthMap.get(label) ?? { revenue: 0, orders: 0 };
    prev.revenue += order.totalAmount;
    prev.orders += 1;
    monthMap.set(label, prev);
  }

  const monthlyRevenue = Array.from(monthMap.entries()).map(([month, val]) => ({
    month,
    revenue: val.revenue,
    orders: val.orders,
  }));

  const categoryMap = new Map<string, { revenue: number; units: number }>();
  for (const cat of snapshot.categories) {
    categoryMap.set(cat.name, { revenue: 0, units: 0 });
  }
  const prodCategoryMap = new Map(snapshot.products.map((p) => [p.id, p.categoryName]));

  for (const order of nonCancelledOrders) {
    for (const item of order.items) {
      const catName = prodCategoryMap.get(item.productId) ?? 'Other';
      const entry = categoryMap.get(catName) ?? { revenue: 0, units: 0 };
      entry.revenue += item.lineTotal;
      entry.units += item.quantity;
      categoryMap.set(catName, entry);
    }
  }

  const categorySales = Array.from(categoryMap.entries()).map(([category, val]) => ({
    category,
    revenue: val.revenue,
    units: val.units,
  }));

  const statuses: OrderStatus[] = [
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];
  const orderStatusDistribution = statuses.map((status) => ({
    status,
    count: snapshot.orders.filter((o) => o.orderStatus === status).length,
  }));

  const analytics: AdminAnalytics = {
    totalOrders: snapshot.orders.length,
    totalRevenue,
    totalCustomers,
    totalProducts: snapshot.products.length,
    pendingOrders,
    lowStockProducts,
    bestSellingProducts,
    monthlyRevenue,
    categorySales,
    orderStatusDistribution,
  };

  res.json({ analytics });
});

adminRouter.get('/customers', (_req, res) => {
  const snapshot = db.read();
  const customers = snapshot.users
    .filter((u) => u.role === 'customer')
    .map((u) => {
      const userOrders = snapshot.orders.filter(
        (o) =>
          o.userId === u.id ||
          o.customerEmail.toLowerCase() === u.email.toLowerCase()
      );
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        isActive: u.isActive,
        createdAt: u.createdAt,
        orderCount: userOrders.length,
        totalSpent: userOrders
          .filter((o) => o.orderStatus !== 'cancelled')
          .reduce((sum, o) => sum + o.totalAmount, 0),
        orders: userOrders,
      };
    });

  res.json({ customers });
});

adminRouter.patch('/customers/:id/status', (req, res) => {
  const { id } = req.params;
  const { isActive } = req.body ?? {};
  let found = false;

  db.update((draft) => {
    const user = draft.users.find((u) => u.id === id && u.role === 'customer');
    if (user) {
      user.isActive = Boolean(isActive);
      found = true;
    }
  });

  if (!found) {
    res.status(404).json({ error: 'Customer account not found.' });
    return;
  }

  res.json({ success: true });
});

adminRouter.get('/promotions', (_req, res) => {
  res.json({ promotions: db.read().promotions });
});

adminRouter.put('/promotions/:id', (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  let updated = null;

  db.update((draft) => {
    const promo = draft.promotions.find((p) => p.id === id);
    if (!promo) return;
    if (body.title !== undefined) promo.title = String(body.title).trim();
    if (body.subtitle !== undefined) promo.subtitle = String(body.subtitle).trim();
    if (body.ctaLabel !== undefined) promo.ctaLabel = String(body.ctaLabel).trim();
    if (body.ctaLink !== undefined) promo.ctaLink = sanitizeHref(body.ctaLink, '/shop');
    if (body.imageUrl !== undefined) promo.imageUrl = sanitizeImageUrl(body.imageUrl, promo.imageUrl);
    if (body.discountCode !== undefined)
      promo.discountCode = String(body.discountCode).trim().toUpperCase();
    if (body.discountPercent !== undefined)
      promo.discountPercent = Math.min(80, Math.max(0, Number(body.discountPercent) || 0));
    if (body.isActive !== undefined) promo.isActive = Boolean(body.isActive);
    updated = promo;
  });

  if (!updated) {
    res.status(404).json({ error: 'Promotion not found.' });
    return;
  }

  res.json({ promotion: updated });
});

adminRouter.post('/promotions', (req, res) => {
  const body = req.body ?? {};
  if (!body.title) {
    res.status(400).json({ error: 'Promotion title is required.' });
    return;
  }
  const newPromo = {
    id: `promo-${crypto.randomUUID().slice(0, 6)}`,
    title: String(body.title).trim(),
    subtitle: String(body.subtitle ?? '').trim(),
    ctaLabel: String(body.ctaLabel ?? 'Shop Now').trim(),
    ctaLink: sanitizeHref(body.ctaLink, '/shop'),
    imageUrl: sanitizeImageUrl(
      body.imageUrl,
      '/src/assets/images/promo_upgrade_banner_1794926560929.jpg'
    ),
    discountCode: String(body.discountCode ?? '').trim().toUpperCase(),
    discountPercent: Math.min(80, Math.max(0, Number(body.discountPercent) || 0)),
    isActive: body.isActive !== false,
  };
  db.update((draft) => {
    draft.promotions.push(newPromo);
  });
  res.status(201).json({ promotion: newPromo });
});

adminRouter.get('/subscribers', (_req, res) => {
  res.json({ subscribers: db.read().newsletterSubscribers });
});

adminRouter.delete('/subscribers/:id', (req, res) => {
  const { id } = req.params;
  db.update((draft) => {
    draft.newsletterSubscribers = draft.newsletterSubscribers.filter((s) => s.id !== id);
  });
  res.json({ success: true });
});

adminRouter.get('/messages', (_req, res) => {
  res.json({ messages: db.read().contactMessages });
});

adminRouter.patch('/messages/:id', (req, res) => {
  const { id } = req.params;
  const status = req.body?.status === 'resolved' ? 'resolved' : 'new';
  let found = false;
  db.update((draft) => {
    const msg = draft.contactMessages.find((m) => m.id === id);
    if (msg) {
      msg.status = status;
      found = true;
    }
  });
  if (!found) {
    res.status(404).json({ error: 'Inquiry not found.' });
    return;
  }
  res.json({ success: true, status });
});

adminRouter.delete('/messages/:id', (req, res) => {
  const { id } = req.params;
  db.update((draft) => {
    draft.contactMessages = draft.contactMessages.filter((m) => m.id !== id);
  });
  res.json({ success: true });
});

adminRouter.get('/reviews', (_req, res) => {
  res.json({ reviews: db.read().reviews });
});

adminRouter.delete('/reviews/:id', (req, res) => {
  const { id } = req.params;
  let removed = false;
  db.update((draft) => {
    const target = draft.reviews.find((r) => r.id === id);
    if (!target) return;
    removed = true;
    draft.reviews = draft.reviews.filter((r) => r.id !== id);
    if (target.productId) {
      const product = draft.products.find((p) => p.id === target.productId);
      if (product) {
        const remaining = draft.reviews.filter(
          (r) => r.productId === product.id && !r.isDemo
        );
        product.reviewCount = remaining.length;
        product.rating =
          remaining.length > 0
            ? Number(
                (remaining.reduce((sum, r) => sum + r.rating, 0) / remaining.length).toFixed(1)
              )
            : null;
      }
    }
  });
  if (!removed) {
    res.status(404).json({ error: 'Review not found.' });
    return;
  }
  res.json({ success: true });
});

adminRouter.post('/clear-demo-data', (_req, res) => {
  let removedCounts = { orders: 0, reviews: 0, subscribers: 0 };
  db.update((draft) => {
    const prevOrders = draft.orders.length;
    draft.orders = draft.orders.filter((o) => !o.id.startsWith('ord-demo-'));
    removedCounts.orders = prevOrders - draft.orders.length;

    const prevReviews = draft.reviews.length;
    draft.reviews = draft.reviews.filter((r) => !r.isDemo && !r.id.startsWith('rev-demo-'));
    removedCounts.reviews = prevReviews - draft.reviews.length;

    const prevSubs = draft.newsletterSubscribers.length;
    draft.newsletterSubscribers = draft.newsletterSubscribers.filter(
      (s) => s.email !== 'collector.demo@example.com'
    );
    removedCounts.subscribers = prevSubs - draft.newsletterSubscribers.length;
  });
  res.json({ success: true, removed: removedCounts });
});

adminRouter.put('/settings', (req, res) => {
  const body = req.body ?? {};
  let updatedSettings = db.read().storeSettings;

  db.update((draft) => {
    const s = draft.storeSettings;
    if (body.storeName !== undefined) s.storeName = String(body.storeName).trim() || 'Planet Z Mart';
    if (body.tagline !== undefined) s.tagline = String(body.tagline).trim();
    if (body.logoText !== undefined) s.logoText = String(body.logoText).trim() || 'Planet Z Mart';
    if (body.contactEmail !== undefined) s.contactEmail = String(body.contactEmail).trim();
    if (body.contactPhone !== undefined) s.contactPhone = String(body.contactPhone).trim();
    if (body.contactAddress !== undefined) s.contactAddress = String(body.contactAddress).trim();
    if (Array.isArray(body.announcementMessages)) {
      s.announcementMessages = body.announcementMessages
        .map((m: string) => String(m).trim())
        .filter(Boolean);
    }
    if (body.deliveryChargeDhaka !== undefined) {
      s.deliveryChargeDhaka = Math.max(0, Number(body.deliveryChargeDhaka) || 0);
    }
    if (body.deliveryChargeOutside !== undefined) {
      s.deliveryChargeOutside = Math.max(0, Number(body.deliveryChargeOutside) || 0);
    }
    if (body.freeDeliveryThreshold !== undefined) {
      s.freeDeliveryThreshold = Math.max(0, Number(body.freeDeliveryThreshold) || 0);
    }
    if (Array.isArray(body.paymentMethods)) {
      const validIds: PaymentMethodId[] = ['cod', 'bkash', 'nagad', 'bank_transfer'];
      s.paymentMethods = body.paymentMethods
        .filter((pm: unknown) => pm && typeof pm === 'object')
        .map((pm: Record<string, unknown>) => ({
          id: validIds.includes(pm.id as PaymentMethodId)
            ? (pm.id as PaymentMethodId)
            : 'cod',
          name: String(pm.name ?? '').trim(),
          description: String(pm.description ?? '').trim(),
          instructions: String(pm.instructions ?? '').trim(),
          enabled: Boolean(pm.enabled),
          isIntegratedGateway: false,
        }))
        .filter((pm: { name: string }) => pm.name.length > 0);
    }
    if (body.socialLinks && typeof body.socialLinks === 'object') {
      const sl = body.socialLinks as Record<string, unknown>;
      s.socialLinks = {
        facebook: sanitizeHref(String(sl.facebook ?? s.socialLinks.facebook), 'https://facebook.com'),
        instagram: sanitizeHref(String(sl.instagram ?? s.socialLinks.instagram), 'https://instagram.com'),
        youtube: sanitizeHref(String(sl.youtube ?? s.socialLinks.youtube), 'https://youtube.com'),
      };
    }
    if (body.policies && typeof body.policies === 'object') {
      const pol = body.policies as Record<string, unknown>;
      s.policies = {
        privacy: pol.privacy !== undefined ? String(pol.privacy) : s.policies.privacy,
        terms: pol.terms !== undefined ? String(pol.terms) : s.policies.terms,
        returns: pol.returns !== undefined ? String(pol.returns) : s.policies.returns,
      };
    }
    if (body.defaultSellerInfo && typeof body.defaultSellerInfo === 'object') {
      const ds = body.defaultSellerInfo as Record<string, unknown>;
      s.defaultSellerInfo = {
        sellerId: String(ds.sellerId ?? '').trim(),
        name: String(ds.name ?? '').trim(),
        storeName: String(ds.storeName ?? '').trim(),
        level: String(ds.level ?? '').trim(),
        deliveryScore: String(ds.deliveryScore ?? '').trim(),
        itemScore: String(ds.itemScore ?? '').trim(),
        serviceScore: String(ds.serviceScore ?? '').trim(),
      };
    }
    updatedSettings = s;
  });

  res.json({ settings: updatedSettings });
});

adminRouter.post('/products/extract-from-screenshots', (req, res) => {
  uploadScreenshots.array('screenshots', 10)(req, res, async (uploadErr) => {
    if (uploadErr) {
      res.status(400).json({ error: uploadErr.message || 'Screenshot upload failed.' });
      return;
    }

    const rawFiles = Array.isArray(req.files) ? req.files : [];
    const invalidFiles = rawFiles.filter((f) => !hasValidImageSignature(f.path));
    if (invalidFiles.length > 0) {
      for (const f of rawFiles) {
        try {
          fs.unlinkSync(f.path);
        } catch {
          // Ignore cleanup errors
        }
      }
      res.status(400).json({
        error: 'One or more uploaded screenshots are not valid JPG, PNG, or WebP images.',
      });
      return;
    }

    const uploadedFiles = rawFiles.map((f) => ({
      filename: f.filename,
      path: f.path,
      mimetype: f.mimetype,
      originalname: f.originalname,
    }));

    const body = req.body ?? {};
    const featuresText = String(body.features ?? '');
    const overrideCategoryId = body.categoryId ? String(body.categoryId).trim() : undefined;
    const rawPrice = Number(body.price);
    const overridePrice = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : undefined;
    const rawStock = Number(body.stock);
    const overrideStock =
      body.stock !== undefined &&
      body.stock !== '' &&
      Number.isInteger(rawStock) &&
      rawStock >= 0
        ? rawStock
        : undefined;

    try {
      const snapshot = db.read();
      const draft = await extractProductFromScreenshots({
        files: uploadedFiles,
        featuresText,
        categories: snapshot.categories,
        uploadsDir: UPLOADS_DIR,
        overrideCategoryId,
        overridePrice,
        overrideStock,
      });
      res.json({ draft });
    } catch (err) {
      if (err instanceof ExtractorHttpError) {
        res.status(err.status).json({ error: err.message });
        return;
      }
      res.status(500).json({
        error: (err as Error)?.message || 'Failed to analyze product screenshots.',
      });
    }
  });
});

adminRouter.post('/products/extract-from-url', async (req, res) => {
  const body = req.body ?? {};
  const url = String(body.url ?? '').trim();
  const featuresText = String(body.features ?? '');
  const overrideCategoryId = body.categoryId ? String(body.categoryId).trim() : undefined;
  const rawPrice = Number(body.price);
  const overridePrice = Number.isFinite(rawPrice) && rawPrice > 0 ? rawPrice : undefined;
  const rawStock = Number(body.stock);
  const overrideStock =
    body.stock !== undefined &&
    body.stock !== '' &&
    Number.isInteger(rawStock) &&
    rawStock >= 0
      ? rawStock
      : undefined;

  try {
    const snapshot = db.read();
    const draft = await extractProductFromUrl({
      url,
      featuresText,
      categories: snapshot.categories,
      uploadsDir: UPLOADS_DIR,
      overrideCategoryId,
      overridePrice,
      overrideStock,
    });
    res.json({ draft });
  } catch (err) {
    if (err instanceof ExtractorHttpError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    res.status(500).json({
      error: (err as Error)?.message || 'Failed to extract product from link.',
    });
  }
});
