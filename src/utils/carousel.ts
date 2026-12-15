export const DEFAULT_TICKER_ANNOUNCEMENTS: readonly string[] = [
  'Premium Picks. Elevated Living.',
  'Complimentary delivery on orders over ৳5,000.',
  'Use code ELEVATE10 for 10% off.',
];

const LEGACY_SEED_ANNOUNCEMENTS = new Set([
  'Welcome to Planet Z Mart — Premium Picks. Elevated Living.',
  'Discover Premium Gadgets, Imported Watches & Structured Backpacks.',
  'Complimentary delivery on orders over ৳5,000 · Use code ELEVATE10 for 10% off.',
]);

/**
 * Returns the active announcement messages for the top scrolling ticker.
 * Maps initial legacy seed copy to the exact three curated ticker messages,
 * while honoring any distinct custom messages configured by store admins.
 */
export function resolveAnnouncementTickerMessages(configured?: string[]): string[] {
  const cleaned = (configured ?? []).map((m) => m.trim()).filter(Boolean);
  if (cleaned.length === 0) {
    return [...DEFAULT_TICKER_ANNOUNCEMENTS];
  }
  const isLegacyDefault =
    cleaned.every((m) => LEGACY_SEED_ANNOUNCEMENTS.has(m)) &&
    cleaned.length <= LEGACY_SEED_ANNOUNCEMENTS.size;
  if (isLegacyDefault) {
    return [...DEFAULT_TICKER_ANNOUNCEMENTS];
  }
  return cleaned;
}

export type CarouselDesktopColumns = 3 | 4;

export function getVisibleCardsPerView(
  viewportWidth: number,
  desktopColumns: CarouselDesktopColumns = 4
): number {
  if (viewportWidth < 640) return 1;
  const desktopBreakpoint = desktopColumns === 3 ? 1280 : 1024;
  if (viewportWidth < desktopBreakpoint) return 2;
  return desktopColumns;
}

export function getCarouselPageCount(itemCount: number, cardsPerView: number): number {
  if (itemCount <= 0) return 1;
  const safePerView = Math.max(1, cardsPerView);
  return Math.max(1, Math.ceil(itemCount / safePerView));
}

export function clampCarouselPage(page: number, totalPages: number): number {
  if (totalPages <= 1) return 0;
  return Math.max(0, Math.min(page, totalPages - 1));
}

export function computeActivePageFromScroll(
  scrollLeft: number,
  clientWidth: number,
  scrollWidth: number,
  totalPages: number
): number {
  if (totalPages <= 1 || clientWidth <= 0) return 0;
  const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
  if (maxScrollLeft <= 4) return 0;
  if (scrollLeft >= maxScrollLeft - 4) return totalPages - 1;
  const progress = Math.max(0, Math.min(1, scrollLeft / maxScrollLeft));
  return clampCarouselPage(Math.round(progress * (totalPages - 1)), totalPages);
}

export function getTargetScrollLeftForPage(
  page: number,
  clientWidth: number,
  scrollWidth: number,
  totalPages: number
): number {
  if (totalPages <= 1 || clientWidth <= 0) return 0;
  const clamped = clampCarouselPage(page, totalPages);
  const maxScrollLeft = Math.max(0, scrollWidth - clientWidth);
  if (clamped === totalPages - 1) return maxScrollLeft;
  return Math.round((clamped / (totalPages - 1)) * maxScrollLeft);
}
