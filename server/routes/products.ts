import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import multer from 'multer';
import { db } from '../database/db';
import {
  optionalAuth,
  publicWriteRateLimiter,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import {
  filterAndSortProducts,
  sanitizeImageUrl,
  type SortOption,
} from '../../src/utils/commerce';
import { hasValidImageSignature } from '../utils/fileValidation';
import type {
  Product,
  ProductSellerInfo,
  ProductSpecification,
  Review,
} from '../../src/types/store';

export const productsRouter = Router();

function sanitizeSellerInfo(raw: unknown): ProductSellerInfo | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const sellerInfo: ProductSellerInfo = {
    sellerId: String(r.sellerId ?? '').trim(),
    name: String(r.name ?? '').trim(),
    storeName: String(r.storeName ?? '').trim(),
    level: String(r.level ?? '').trim(),
    deliveryScore: String(r.deliveryScore ?? '').trim(),
    itemScore: String(r.itemScore ?? '').trim(),
    serviceScore: String(r.serviceScore ?? '').trim(),
  };
  const hasAnyValue = Object.values(sellerInfo).some((v) => v.length > 0);
  return hasAnyValue ? sellerInfo : null;
}

const UPLOADS_DIR = path.resolve(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp'].includes(ext) ? ext : '.jpg';
    cb(null, `pzm-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${safeExt}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only JPG, PNG, and WebP images up to 5MB are allowed.'));
    }
  },
});

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

productsRouter.get('/', (req, res) => {
  const {
    category,
    search,
    minPrice,
    maxPrice,
    inStock,
    featured,
    bestSeller,
    sort,
  } = req.query;

  const products = filterAndSortProducts(db.read().products, {
    categorySlug: typeof category === 'string' ? category : undefined,
    search: typeof search === 'string' ? search : undefined,
    minPrice: typeof minPrice === 'string' && minPrice !== '' ? Number(minPrice) : undefined,
    maxPrice: typeof maxPrice === 'string' && maxPrice !== '' ? Number(maxPrice) : undefined,
    inStockOnly: inStock === 'true',
    featuredOnly: featured === 'true',
    bestSellersOnly: bestSeller === 'true',
    sortBy: (typeof sort === 'string' ? sort : 'featured') as SortOption,
  });

  res.json({ products });
});

productsRouter.get('/categories', (_req, res) => {
  const categories = [...db.read().categories].sort((a, b) => a.sortOrder - b.sortOrder);
  res.json({ categories });
});

productsRouter.post('/categories', requireAdmin, (req, res) => {
  const { name, description, imageUrl } = req.body ?? {};
  const cleanName = String(name ?? '').trim();
  if (cleanName.length < 2) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const slug = slugify(cleanName);
  const existing = db.read().categories.find((c) => c.slug === slug);
  if (existing) {
    res.status(409).json({ error: 'A category with this name already exists.' });
    return;
  }

  const newCat = {
    id: `cat-${crypto.randomUUID().slice(0, 8)}`,
    name: cleanName,
    slug,
    description: String(description ?? '').trim(),
    imageUrl: sanitizeImageUrl(
      String(imageUrl ?? '').trim(),
      '/src/assets/images/prod_gadget_earbuds_1794926562068.jpg'
    ),
    sortOrder: db.read().categories.length + 1,
  };

  db.update((draft) => {
    draft.categories.push(newCat);
  });

  res.status(201).json({ category: newCat });
});

productsRouter.get('/:slugOrId', (req, res) => {
  const { slugOrId } = req.params;
  const snapshot = db.read();
  const product = snapshot.products.find(
    (p) => p.slug === slugOrId || p.id === slugOrId
  );
  if (!product) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const related = snapshot.products
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 4);

  const reviews = snapshot.reviews.filter((r) => r.productId === product.id);
  res.json({ product, related, reviews });
});

productsRouter.post('/:id/reviews', publicWriteRateLimiter, optionalAuth, (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const { authorName, rating, comment } = req.body ?? {};
  const numRating = Number(rating);
  const cleanComment = String(comment ?? '').trim().slice(0, 2000);

  if (!Number.isInteger(numRating) || numRating < 1 || numRating > 5) {
    res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    return;
  }
  if (cleanComment.length < 5) {
    res.status(400).json({ error: 'Please write a short review (at least 5 characters).' });
    return;
  }

  const cleanAuthor = (
    req.authUser?.name || String(authorName ?? '').trim() || 'Verified Shopper'
  ).slice(0, 80);

  let createdReview: Review | null = null;
  let updatedProduct: Product | null = null;

  try {
    db.update((draft) => {
      const product = draft.products.find((p) => p.id === id);
      if (!product) throw new Error('Product not found.');

      createdReview = {
        id: `rev-${crypto.randomUUID()}`,
        productId: product.id,
        authorName: cleanAuthor,
        authorLocation: 'Bangladesh',
        rating: numRating,
        comment: cleanComment,
        isDemo: false,
        createdAt: new Date().toISOString(),
      };
      draft.reviews.unshift(createdReview);

      const productReviews = draft.reviews.filter(
        (r) => r.productId === product.id && !r.isDemo
      );
      product.reviewCount = productReviews.length;
      product.rating =
        productReviews.length > 0
          ? Number(
              (
                productReviews.reduce((sum, r) => sum + r.rating, 0) /
                productReviews.length
              ).toFixed(1)
            )
          : null;
      updatedProduct = product;
    });
  } catch (err) {
    res.status(404).json({ error: (err as Error).message });
    return;
  }

  res.status(201).json({ review: createdReview, product: updatedProduct });
});

productsRouter.post('/upload-image', requireAdmin, (req, res) => {
  upload.single('image')(req, res, (err) => {
    if (err) {
      res.status(400).json({ error: err.message });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: 'Please select an image file to upload.' });
      return;
    }
    if (!hasValidImageSignature(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        // Ignore cleanup errors
      }
      res.status(400).json({ error: 'Uploaded file content is not a valid JPG, PNG, or WebP image.' });
      return;
    }
    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  });
});

productsRouter.post('/', requireAdmin, (req, res) => {
  const body = req.body ?? {};
  const name = String(body.name ?? '').trim();
  const categoryId = String(body.categoryId ?? '').trim();
  const price = Number(body.price);
  const stock = Number(body.stock ?? 0);

  if (name.length < 2) {
    res.status(400).json({ error: 'Product name is required.' });
    return;
  }
  if (!Number.isFinite(price) || price <= 0) {
    res.status(400).json({ error: 'Price must be a positive number.' });
    return;
  }
  if (!Number.isInteger(stock) || stock < 0) {
    res.status(400).json({ error: 'Stock must be a non-negative integer.' });
    return;
  }

  const snapshot = db.read();
  const category = snapshot.categories.find((c) => c.id === categoryId);
  if (!category) {
    res.status(400).json({ error: 'Please select a valid product category.' });
    return;
  }

  const baseSlug = slugify(name);
  const uniqueSlug = snapshot.products.some((p) => p.slug === baseSlug)
    ? `${baseSlug}-${Date.now().toString().slice(-4)}`
    : baseSlug;

  const originalPrice =
    body.originalPrice !== null &&
    body.originalPrice !== '' &&
    Number(body.originalPrice) > price
      ? Number(body.originalPrice)
      : null;

  const specs: ProductSpecification[] = Array.isArray(body.specifications)
    ? body.specifications
        .filter((s: { label?: string; value?: string }) => s?.label && s?.value)
        .map((s: { id?: string; label: string; value: string }) => ({
          id: s.id || `sp-${crypto.randomUUID().slice(0, 6)}`,
          label: String(s.label).trim(),
          value: String(s.value).trim(),
        }))
    : [];

  const images: string[] = Array.isArray(body.images)
    ? body.images.map((img: string) => sanitizeImageUrl(img)).filter(Boolean)
    : [];

  const showcaseImages: string[] = Array.isArray(body.showcaseImages)
    ? body.showcaseImages.map((img: string) => sanitizeImageUrl(img)).filter(Boolean)
    : [];

  const sellerInfo = sanitizeSellerInfo(body.sellerInfo);

  const now = new Date().toISOString();
  const newProduct: Product = {
    id: `prod-${crypto.randomUUID().slice(0, 8)}`,
    name,
    slug: uniqueSlug,
    sku: String(body.sku ?? `PZM-${Date.now().toString().slice(-5)}`).trim(),
    categoryId: category.id,
    categoryName: category.name,
    categorySlug: category.slug,
    shortDescription: String(body.shortDescription ?? '').trim(),
    description: String(body.description ?? '').trim(),
    price,
    originalPrice,
    stock,
    isAvailable: body.isAvailable !== false,
    isFeatured: Boolean(body.isFeatured),
    featuredOrder: Math.max(
      1,
      Number.isFinite(Number(body.featuredOrder))
        ? Math.floor(Number(body.featuredOrder))
        : snapshot.products.length + 1
    ),
    isBestSeller: Boolean(body.isBestSeller),
    salesCount: 0,
    rating: null,
    reviewCount: 0,
    isDemoData: Boolean(body.isDemoData),
    images: images.length > 0 ? images : [category.imageUrl],
    ...(showcaseImages.length > 0 ? { showcaseImages } : {}),
    specifications: specs,
    ...(sellerInfo ? { sellerInfo } : {}),
    colors: Array.isArray(body.colors)
      ? body.colors.map((c: string) => String(c).trim()).filter(Boolean)
      : [],
    brand: body.brand ? String(body.brand).trim() : undefined,
    model: body.model ? String(body.model).trim() : undefined,
    createdAt: now,
    updatedAt: now,
  };

  db.update((draft) => {
    draft.products.unshift(newProduct);
  });

  res.status(201).json({ product: newProduct });
});

productsRouter.put('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const body = req.body ?? {};
  let updated: Product | null = null;

  try {
    db.update((draft) => {
      const product = draft.products.find((p) => p.id === id);
      if (!product) throw new Error('Product not found.');

      if (body.name !== undefined) {
        const cleanName = String(body.name).trim();
        if (cleanName.length < 2) throw new Error('Product name is too short.');
        product.name = cleanName;
      }

      if (body.categoryId !== undefined) {
        const cat = draft.categories.find((c) => c.id === body.categoryId);
        if (!cat) throw new Error('Invalid category selected.');
        product.categoryId = cat.id;
        product.categoryName = cat.name;
        product.categorySlug = cat.slug;
      }

      if (body.price !== undefined) {
        const numPrice = Number(body.price);
        if (!Number.isFinite(numPrice) || numPrice <= 0) {
          throw new Error('Price must be greater than zero.');
        }
        product.price = numPrice;
      }

      if (body.originalPrice !== undefined) {
        const numOrig =
          body.originalPrice === null || body.originalPrice === ''
            ? null
            : Number(body.originalPrice);
        product.originalPrice =
          numOrig !== null && numOrig > product.price ? numOrig : null;
      }

      if (body.stock !== undefined) {
        const numStock = Number(body.stock);
        if (!Number.isInteger(numStock) || numStock < 0) {
          throw new Error('Stock must be a non-negative integer.');
        }
        product.stock = numStock;
      }

      if (body.sku !== undefined) product.sku = String(body.sku).trim();
      if (body.shortDescription !== undefined)
        product.shortDescription = String(body.shortDescription).trim();
      if (body.description !== undefined)
        product.description = String(body.description).trim();
      if (body.isAvailable !== undefined) product.isAvailable = Boolean(body.isAvailable);
      if (body.isFeatured !== undefined) product.isFeatured = Boolean(body.isFeatured);
      if (body.featuredOrder !== undefined) {
        const numOrder = Number(body.featuredOrder);
        if (Number.isFinite(numOrder) && numOrder >= 1) {
          product.featuredOrder = Math.floor(numOrder);
        }
      }
      if (body.isBestSeller !== undefined)
        product.isBestSeller = Boolean(body.isBestSeller);
      if (body.isDemoData !== undefined) product.isDemoData = Boolean(body.isDemoData);
      if (body.brand !== undefined) product.brand = String(body.brand).trim();
      if (body.model !== undefined) product.model = String(body.model).trim();

      if (Array.isArray(body.images)) {
        const cleanImages = body.images
          .map((img: string) => sanitizeImageUrl(img))
          .filter(Boolean);
        if (cleanImages.length > 0) product.images = cleanImages;
      }

      if (Array.isArray(body.showcaseImages)) {
        product.showcaseImages = body.showcaseImages
          .map((img: string) => sanitizeImageUrl(img))
          .filter(Boolean);
      }

      const nextSellerInfo = sanitizeSellerInfo(body.sellerInfo);
      if (nextSellerInfo !== undefined) {
        product.sellerInfo = nextSellerInfo;
      }

      if (Array.isArray(body.specifications)) {
        product.specifications = body.specifications
          .filter((s: { label?: string; value?: string }) => s?.label && s?.value)
          .map((s: { id?: string; label: string; value: string }) => ({
            id: s.id || `sp-${crypto.randomUUID().slice(0, 6)}`,
            label: String(s.label).trim(),
            value: String(s.value).trim(),
          }));
      }

      if (Array.isArray(body.colors)) {
        product.colors = body.colors
          .map((c: string) => String(c).trim())
          .filter(Boolean);
      }

      product.updatedAt = new Date().toISOString();
      updated = product;
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  res.json({ product: updated });
});

productsRouter.delete('/:id', requireAdmin, (req, res) => {
  const { id } = req.params;
  const exists = db.read().products.some((p) => p.id === id);
  if (!exists) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  db.update((draft) => {
    draft.products = draft.products.filter((p) => p.id !== id);
    for (const user of draft.users) {
      if (Array.isArray(user.wishlistProductIds) && user.wishlistProductIds.includes(id)) {
        user.wishlistProductIds = user.wishlistProductIds.filter((wid) => wid !== id);
      }
    }
  });

  res.json({ success: true });
});
