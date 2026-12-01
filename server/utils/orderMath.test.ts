import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAuthoritativeOrder, generateOrderNumber } from './orderMath';
import type { Product, Promotion, StoreSettings } from '../../src/types/store';

const sampleSettings: StoreSettings = {
  storeName: 'Planet Z Mart',
  tagline: 'Premium Picks. Elevated Living.',
  logoText: 'Planet Z Mart',
  contactEmail: 'support@planetzmart.com',
  contactPhone: '+880 1700-123456',
  contactAddress: 'Dhaka',
  announcementMessages: [],
  deliveryChargeDhaka: 80,
  deliveryChargeOutside: 150,
  freeDeliveryThreshold: 5000,
  paymentMethods: [],
  socialLinks: { facebook: '', instagram: '', youtube: '' },
  policies: { privacy: '', terms: '', returns: '' },
};

const sampleProducts: Product[] = [
  {
    id: 'p1',
    name: 'Watch A',
    slug: 'watch-a',
    sku: 'SKU-1',
    categoryId: 'c1',
    categoryName: 'Watches',
    categorySlug: 'imported-watches',
    shortDescription: 'Watch',
    description: 'Watch',
    price: 4000,
    originalPrice: null,
    stock: 3,
    isAvailable: true,
    isFeatured: true,
    featuredOrder: 1,
    isBestSeller: false,
    salesCount: 2,
    rating: null,
    reviewCount: 0,
    isDemoData: true,
    images: ['/w.jpg'],
    specifications: [],
    colors: ['Navy'],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const samplePromos: Promotion[] = [
  {
    id: 'promo-1',
    title: 'Promo',
    subtitle: 'Sub',
    ctaLabel: 'Shop',
    ctaLink: '/shop',
    imageUrl: '/p.jpg',
    discountCode: 'ELEVATE10',
    discountPercent: 10,
    isActive: true,
  },
];

test('buildAuthoritativeOrder computes totals and stock updates server-side', () => {
  const result = buildAuthoritativeOrder({
    requestedItems: [{ productId: 'p1', quantity: 2 }],
    products: sampleProducts,
    storeSettings: sampleSettings,
    promotions: samplePromos,
    city: 'Dhaka',
    promoCode: 'elevate10',
  });

  assert.equal(result.subtotal, 8000);
  assert.equal(result.discountAmount, 800);
  assert.equal(result.deliveryCharge, 0);
  assert.equal(result.totalAmount, 7200);
  assert.equal(result.stockUpdates[0].newStock, 1);
  assert.equal(result.stockUpdates[0].newSalesCount, 4);
});

test('buildAuthoritativeOrder rejects exceeding stock and invalid promo codes', () => {
  assert.throws(
    () =>
      buildAuthoritativeOrder({
        requestedItems: [{ productId: 'p1', quantity: 5 }],
        products: sampleProducts,
        storeSettings: sampleSettings,
        promotions: samplePromos,
        city: 'Dhaka',
      }),
    /Only 3 unit/
  );

  assert.throws(
    () =>
      buildAuthoritativeOrder({
        requestedItems: [{ productId: 'p1', quantity: 1 }],
        products: sampleProducts,
        storeSettings: sampleSettings,
        promotions: samplePromos,
        city: 'Sylhet',
        promoCode: 'FAKE50',
      }),
    /invalid or inactive/
  );
});

test('generateOrderNumber follows PZM-YYYYMMDD-XXXX format', () => {
  const id = generateOrderNumber(new Date('2026-11-17T10:00:00.000Z'));
  assert.match(id, /^PZM-20261117-\d{4}$/);
});
