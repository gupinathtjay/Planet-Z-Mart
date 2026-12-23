import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAuthoritativeOrder,
  generateOrderNumber,
  maskCustomerName,
} from './orderMath';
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
    colors: ['Navy', 'Black'],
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

test('buildAuthoritativeOrder prevents stock bypass via duplicate product lines across colors', () => {
  assert.throws(
    () =>
      buildAuthoritativeOrder({
        requestedItems: [
          { productId: 'p1', quantity: 2, selectedColor: 'Navy' },
          { productId: 'p1', quantity: 2, selectedColor: 'Black' },
        ],
        products: sampleProducts,
        storeSettings: sampleSettings,
        promotions: samplePromos,
        city: 'Dhaka',
      }),
    /Only 3 unit/
  );
});

test('buildAuthoritativeOrder rejects zero, negative, float, excessive quantities, and malformed productId', () => {
  for (const qty of [0, -1, 1.5, 1000, NaN]) {
    assert.throws(
      () =>
        buildAuthoritativeOrder({
          requestedItems: [{ productId: 'p1', quantity: qty }],
          products: sampleProducts,
          storeSettings: sampleSettings,
          promotions: samplePromos,
          city: 'Dhaka',
        }),
      /Invalid product quantity/
    );
  }

  assert.throws(
    () =>
      buildAuthoritativeOrder({
        requestedItems: [{ productId: { $ne: '' } as unknown as string, quantity: 1 }],
        products: sampleProducts,
        storeSettings: sampleSettings,
        promotions: samplePromos,
        city: 'Dhaka',
      }),
    /Invalid order item/
  );
});

test('generateOrderNumber follows PZM-YYYYMMDD-XXXX format', () => {
  const id = generateOrderNumber(new Date('2026-11-17T10:00:00.000Z'));
  assert.match(id, /^PZM-20261117-\d{4}$/);
});

test('maskCustomerName masks surname and single-word names for public tracking', () => {
  assert.equal(maskCustomerName('Tariq Rahman'), 'Tariq R.');
  assert.equal(maskCustomerName('Amina Khatun Chowdhury'), 'Amina C.');
  assert.equal(maskCustomerName('Nabil'), 'Na***');
  assert.equal(maskCustomerName(''), 'Customer');
});
