import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TICKER_ANNOUNCEMENTS,
  clampCarouselPage,
  computeActivePageFromScroll,
  getCarouselPageCount,
  getTargetScrollLeftForPage,
  getVisibleCardsPerView,
  resolveAnnouncementTickerMessages,
} from './carousel';

test('resolveAnnouncementTickerMessages returns exact required announcements for empty or legacy defaults', () => {
  assert.deepEqual(resolveAnnouncementTickerMessages(), [...DEFAULT_TICKER_ANNOUNCEMENTS]);
  assert.deepEqual(resolveAnnouncementTickerMessages([]), [
    'Premium Picks. Elevated Living.',
    'Complimentary delivery on orders over ৳5,000.',
    'Use code ELEVATE10 for 10% off.',
  ]);
  assert.deepEqual(
    resolveAnnouncementTickerMessages([
      'Welcome to Planet Z Mart — Premium Picks. Elevated Living.',
      'Discover Premium Gadgets, Imported Watches & Structured Backpacks.',
      'Complimentary delivery on orders over ৳5,000 · Use code ELEVATE10 for 10% off.',
    ]),
    [
      'Premium Picks. Elevated Living.',
      'Complimentary delivery on orders over ৳5,000.',
      'Use code ELEVATE10 for 10% off.',
    ]
  );
});

test('resolveAnnouncementTickerMessages preserves distinct custom admin announcements', () => {
  assert.deepEqual(
    resolveAnnouncementTickerMessages(['  Eid Collection Live  ', 'Free Shipping Dhaka']),
    ['Eid Collection Live', 'Free Shipping Dhaka']
  );
});

test('getVisibleCardsPerView adapts cleanly across mobile, tablet, and desktop', () => {
  assert.equal(getVisibleCardsPerView(390, 4), 1);
  assert.equal(getVisibleCardsPerView(768, 4), 2);
  assert.equal(getVisibleCardsPerView(1440, 4), 4);
  assert.equal(getVisibleCardsPerView(1024, 3), 2);
  assert.equal(getVisibleCardsPerView(1440, 3), 3);
});

test('carousel page counts, clamping, and scroll math stay accurate', () => {
  assert.equal(getCarouselPageCount(1, 4), 1);
  assert.equal(getCarouselPageCount(8, 4), 2);
  assert.equal(getCarouselPageCount(5, 2), 3);

  assert.equal(clampCarouselPage(-2, 3), 0);
  assert.equal(clampCarouselPage(5, 3), 2);

  // Suppose 8 items in 4-col view => scrollWidth 2400, clientWidth 1200, maxScroll 1200, 2 pages
  assert.equal(getTargetScrollLeftForPage(0, 1200, 2400, 2), 0);
  assert.equal(getTargetScrollLeftForPage(1, 1200, 2400, 2), 1200);
  assert.equal(computeActivePageFromScroll(0, 1200, 2400, 2), 0);
  assert.equal(computeActivePageFromScroll(1198, 1200, 2400, 2), 1);
});
