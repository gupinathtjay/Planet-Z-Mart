import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateCartTotals,
  calculateDiscountPercent,
  filterAndSortProducts,
  formatBDT,
  resolveProductDetailTabs,
  sanitizeHref,
  sanitizeImageUrl,
  SPECIFICATION_TEMPLATES,
} from './commerce';
import type { Product } from '../types/store';

const makeProduct = (overrides: Partial<Product>): Product => ({
  id: 'p1',
  name: 'Chronograph Watch',
  slug: 'chronograph-watch',
  sku: 'PZM-01',
  categoryId: 'cat-watches',
  categoryName: 'Premium Imported Watches',
  categorySlug: 'imported-watches',
  shortDescription: 'Sapphire crystal timepiece',
  description: 'Full stainless steel case.',
  price: 12000,
  originalPrice: 15000,
  stock: 10,
  isAvailable: true,
  isFeatured: true,
  featuredOrder: 1,
  isBestSeller: false,
  salesCount: 15,
  rating: null,
  reviewCount: 0,
  isDemoData: true,
  images: ['/img.jpg'],
  specifications: [{ id: 's1', label: 'Movement', value: 'Quartz Chronograph' }],
  colors: ['Midnight Navy'],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

test('formatBDT formats integer currency cleanly', () => {
  assert.equal(formatBDT(14500), '৳14,500');
  assert.equal(formatBDT(0), '৳0');
});

test('calculateDiscountPercent computes accurate percentage or zero', () => {
  assert.equal(calculateDiscountPercent(12000, 15000), 20);
  assert.equal(calculateDiscountPercent(15000, 15000), 0);
  assert.equal(calculateDiscountPercent(15000, null), 0);
});

test('calculateCartTotals handles delivery thresholds and promo discounts', () => {
  const belowThreshold = calculateCartTotals({
    items: [{ price: 2000, originalPrice: 2500, quantity: 1 }],
    city: 'Dhaka',
    deliveryChargeDhaka: 80,
    deliveryChargeOutside: 150,
    freeDeliveryThreshold: 5000,
  });
  assert.equal(belowThreshold.subtotal, 2000);
  assert.equal(belowThreshold.deliveryCharge, 80);
  assert.equal(belowThreshold.total, 2080);
  assert.equal(belowThreshold.savingsFromOriginal, 500);

  const outsideFree = calculateCartTotals({
    items: [{ price: 6000, originalPrice: null, quantity: 1 }],
    city: 'Chattogram',
    deliveryChargeDhaka: 80,
    deliveryChargeOutside: 150,
    freeDeliveryThreshold: 5000,
    promoDiscountPercent: 10,
  });
  assert.equal(outsideFree.promoDiscount, 600);
  assert.equal(outsideFree.deliveryCharge, 0);
  assert.equal(outsideFree.total, 5400);
});

test('filterAndSortProducts supports category grouping, search, and price sort', () => {
  const catalog: Product[] = [
    makeProduct({ id: '1', name: 'Aether Watch', price: 18500, categorySlug: 'imported-watches' }),
    makeProduct({
      id: '2',
      name: 'Vanguard Laptop Pack',
      price: 5200,
      categorySlug: 'laptop-backpacks',
      categoryName: 'Premium Laptop Backpacks',
      isFeatured: false,
      salesCount: 42,
      specifications: [{ id: 's2', label: 'Material', value: 'Ballistic Nylon' }],
    }),
    makeProduct({
      id: '3',
      name: 'Titan HardShell',
      price: 6800,
      categorySlug: 'hardshell-backpacks',
      categoryName: 'Premium HardShell Backpacks',
      stock: 0,
      isAvailable: false,
      specifications: [{ id: 's3', label: 'Material', value: 'Polycarbonate' }],
    }),
  ];

  const backpacks = filterAndSortProducts(catalog, { categorySlug: 'backpacks' });
  assert.equal(backpacks.length, 2);

  const availableOnly = filterAndSortProducts(catalog, {
    categorySlug: 'backpacks',
    inStockOnly: true,
  });
  assert.equal(availableOnly.length, 1);
  assert.equal(availableOnly[0].id, '2');

  const sortedAsc = filterAndSortProducts(catalog, { sortBy: 'price_asc' });
  assert.deepEqual(
    sortedAsc.map((p) => p.id),
    ['2', '3', '1']
  );

  const searched = filterAndSortProducts(catalog, { search: 'chronograph' });
  assert.equal(searched.length, 1);
  assert.equal(searched[0].id, '1');
});

test('resolveProductDetailTabs works for watches, bags, and products with fallback seller info', () => {
  const customWatch = makeProduct({
    showcaseImages: ['/watch-detail-1.png', '/watch-detail-2.png'],
    sellerInfo: {
      sellerId: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
      name: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
      storeName: 'BBBQmshCGIUE0q0YOgvhqc-Aw',
      level: '4.1',
      deliveryScore: '3.4',
      itemScore: '4.1',
      serviceScore: '4',
    },
  });

  const watchTabs = resolveProductDetailTabs(customWatch);
  assert.deepEqual(watchTabs.galleryImages, ['/watch-detail-1.png', '/watch-detail-2.png']);
  assert.equal(watchTabs.sellerRows.find((r) => r.label === 'Level')?.value, '4.1');
  assert.equal(watchTabs.sellerRows.find((r) => r.label === 'Id')?.value, 'BBBQmshCGIUE0q0YOgvhqc-Aw');

  const bagWithoutCustomSeller = makeProduct({
    categorySlug: 'laptop-backpacks',
    images: ['/bag-front.jpg'],
    showcaseImages: [],
    sellerInfo: null,
  });

  const bagTabs = resolveProductDetailTabs(bagWithoutCustomSeller, {
    storeName: 'Planet Z Mart',
    defaultSellerInfo: {
      sellerId: 'PZM-STORE-DHAKA',
      name: 'Planet Z Mart Official',
      storeName: 'Planet Z Mart',
      level: '4.9',
      deliveryScore: '4.8',
      itemScore: '4.9',
      serviceScore: '4.9',
    },
  });
  assert.deepEqual(bagTabs.galleryImages, ['/bag-front.jpg']);
  assert.equal(bagTabs.sellerRows.find((r) => r.label === 'Store Name')?.value, 'Planet Z Mart');
  assert.ok(SPECIFICATION_TEMPLATES.watch.includes('Movement Model'));
  assert.ok(SPECIFICATION_TEMPLATES.bag.includes('Laptop Compartment Size'));
});

test('sanitizeHref and sanitizeImageUrl block unsafe schemes and allow safe URLs', () => {
  assert.equal(sanitizeHref('/shop?category=watches'), '/shop?category=watches');
  assert.equal(sanitizeHref('#featured-products'), '#featured-products');
  assert.equal(sanitizeHref('https://planetzmart.com/about'), 'https://planetzmart.com/about');
  assert.equal(sanitizeHref('javascript:alert(1)', '/shop'), '/shop');
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>', '/shop'), '/shop');
  assert.equal(sanitizeHref('//evil.example/path', '/shop'), '/shop');

  assert.equal(sanitizeImageUrl('/uploads/item.png'), '/uploads/item.png');
  assert.equal(sanitizeImageUrl('https://cdn.example.com/item.jpg'), 'https://cdn.example.com/item.jpg');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('data:image/svg+xml,<svg/>'), '');
  assert.equal(sanitizeImageUrl('//evil.example/img.png'), '');
});
