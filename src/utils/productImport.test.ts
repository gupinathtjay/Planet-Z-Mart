import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildEditableProductFromDraft,
  matchCategoryFromList,
  normalizeExtractedDraft,
  shouldApplyCropBox,
} from './productImport';
import type { Category } from '../types/store';

const sampleCategories: Category[] = [
  {
    id: 'cat-watches',
    name: 'Premium Imported Watches',
    slug: 'imported-watches',
    description: 'Watches',
    imageUrl: '/w.jpg',
    sortOrder: 1,
  },
  {
    id: 'cat-laptop-bags',
    name: 'Premium Laptop Backpacks',
    slug: 'laptop-backpacks',
    description: 'Laptop bags',
    imageUrl: '/b.jpg',
    sortOrder: 2,
  },
];

test('shouldApplyCropBox accepts valid embedded photo regions and skips full-frame screenshots', () => {
  assert.equal(
    shouldApplyCropBox({ ymin: 80, xmin: 180, ymax: 860, xmax: 820 }),
    true
  );
  // Full-frame (>88% area) should not be unnecessarily cropped
  assert.equal(
    shouldApplyCropBox({ ymin: 10, xmin: 10, ymax: 980, xmax: 980 }),
    false
  );
  // Out of bounds or tiny crop rejected
  assert.equal(shouldApplyCropBox({ ymin: -5, xmin: 0, ymax: 500, xmax: 500 }), false);
  assert.equal(shouldApplyCropBox({ ymin: 100, xmin: 100, ymax: 220, xmax: 220 }), false);
  assert.equal(shouldApplyCropBox(null), false);
});

test('matchCategoryFromList respects explicit override and slug fallback', () => {
  assert.equal(
    matchCategoryFromList(sampleCategories, 'imported-watches', 'cat-laptop-bags'),
    'cat-laptop-bags'
  );
  assert.equal(
    matchCategoryFromList(sampleCategories, 'laptop-backpacks'),
    'cat-laptop-bags'
  );
  assert.equal(matchCategoryFromList(sampleCategories, 'unknown'), 'cat-watches');
});

test('normalizeExtractedDraft separates photo screenshots from spec/seller tables and deduplicates specs', () => {
  const draft = normalizeExtractedDraft(
    {
      name: 'Mark Ryden Business Backpack',
      brand: 'Mark Ryden',
      model: 'MR-9031',
      suggestedCategorySlug: 'laptop-backpacks',
      shortDescription: 'Waterproof 15.6-inch USB charging travel backpack.',
      description: 'Detailed multi-paragraph overview for everyday commuters.',
      price: 3250,
      originalPrice: 3900,
      colors: ['Midnight Black', 'Charcoal Grey'],
      specifications: [
        { label: 'Brand', value: 'Mark Ryden' },
        { label: 'brand', value: 'Duplicate should drop' },
        { label: 'Capacity', value: '26L' },
        { label: 'Empty Value', value: '' },
      ],
      sellerInfo: {
        sellerId: 'SEL-99',
        name: 'Supplier Co',
        storeName: 'Official Gear',
        level: '4.8',
        deliveryScore: '4.7',
        itemScore: '4.9',
        serviceScore: '4.8',
      },
    },
    [
      {
        index: 0,
        url: '/uploads/spec-only.png',
        originalUrl: '/uploads/spec-only.png',
        role: 'spec_table',
        cropApplied: false,
        label: 'Specification Table',
      },
      {
        index: 1,
        url: '/uploads/hero-crop.png',
        originalUrl: '/uploads/hero-orig.png',
        role: 'product_photo',
        cropApplied: true,
        label: 'Main Product Angle',
      },
      {
        index: 2,
        url: '/uploads/lifestyle.png',
        originalUrl: '/uploads/lifestyle.png',
        role: 'showcase_photo',
        cropApplied: false,
        label: 'Compartment Detail',
      },
    ],
    sampleCategories,
    { stock: 18 }
  );

  assert.equal(draft.categoryId, 'cat-laptop-bags');
  assert.equal(draft.price, 3250);
  assert.equal(draft.originalPrice, 3900);
  assert.equal(draft.stock, 18);
  assert.deepEqual(draft.images, ['/uploads/hero-crop.png']);
  assert.deepEqual(draft.showcaseImages, [
    '/uploads/hero-crop.png',
    '/uploads/lifestyle.png',
  ]);
  assert.equal(draft.specifications.length, 2);
  assert.equal(draft.specifications[0].label, 'Brand');
  assert.equal(draft.specifications[1].label, 'Capacity');
  assert.equal(draft.sellerInfo?.sellerId, 'SEL-99');

  const editable = buildEditableProductFromDraft(draft, 5);
  assert.equal(editable.featuredOrder, 5);
  assert.equal(editable.isAvailable, true);
});
