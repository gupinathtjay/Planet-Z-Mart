import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Product } from '../types/store';
import { ProductCard } from './ProductCard';
import {
  type CarouselDesktopColumns,
  clampCarouselPage,
  computeActivePageFromScroll,
  getCarouselPageCount,
  getTargetScrollLeftForPage,
  getVisibleCardsPerView,
} from '../utils/carousel';

interface ProductCarouselProps {
  products: Product[];
  ariaLabel: string;
  desktopColumns?: CarouselDesktopColumns;
  resetKey?: string;
}

export const ProductCarousel: React.FC<ProductCarouselProps> = ({
  products,
  ariaLabel,
  desktopColumns = 4,
  resetKey,
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef<number | null>(null);

  const [cardsPerView, setCardsPerView] = useState<number>(() =>
    typeof window !== 'undefined'
      ? getVisibleCardsPerView(window.innerWidth, desktopColumns)
      : desktopColumns
  );
  const [activePage, setActivePage] = useState(0);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const totalPages = useMemo(
    () => getCarouselPageCount(products.length, cardsPerView),
    [products.length, cardsPerView]
  );

  const syncMetrics = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;

    const width = typeof window !== 'undefined' ? window.innerWidth : 1440;
    const nextCardsPerView = getVisibleCardsPerView(width, desktopColumns);
    const nextTotalPages = getCarouselPageCount(products.length, nextCardsPerView);

    const { scrollLeft, clientWidth, scrollWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const prevEnabled = scrollLeft > 4;
    const nextEnabled = maxScroll > 4 && scrollLeft < maxScroll - 4;
    const nextActive = computeActivePageFromScroll(
      scrollLeft,
      clientWidth,
      scrollWidth,
      nextTotalPages
    );

    setCardsPerView((prev) => (prev === nextCardsPerView ? prev : nextCardsPerView));
    setCanScrollPrev((prev) => (prev === prevEnabled ? prev : prevEnabled));
    setCanScrollNext((prev) => (prev === nextEnabled ? prev : nextEnabled));
    setActivePage((prev) => (prev === nextActive ? prev : nextActive));
  }, [desktopColumns, products.length]);

  useEffect(() => {
    syncMetrics();
    const el = trackRef.current;
    if (!el) return;

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        syncMetrics();
      });
      observer.observe(el);
    }

    const onResize = () => syncMetrics();
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', onResize);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [syncMetrics]);

  // Reset scroll to the start whenever product set or filter/sort changes
  const productSignature = useMemo(
    () => products.map((p) => p.id).join('|'),
    [products]
  );

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: 0, behavior: 'auto' });
    setActivePage(0);
    const id = requestAnimationFrame(() => syncMetrics());
    return () => cancelAnimationFrame(id);
  }, [productSignature, resetKey, syncMetrics]);

  const handleScroll = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      syncMetrics();
    });
  }, [syncMetrics]);

  const scrollToPage = useCallback(
    (pageIndex: number) => {
      const el = trackRef.current;
      if (!el) return;
      const clamped = clampCarouselPage(pageIndex, totalPages);
      const targetLeft = getTargetScrollLeftForPage(
        clamped,
        el.clientWidth,
        el.scrollWidth,
        totalPages
      );
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      el.scrollTo({
        left: targetLeft,
        behavior: prefersReduced ? 'auto' : 'smooth',
      });
      setActivePage(clamped);
    },
    [totalPages]
  );

  const handlePrev = () => {
    if (activePage > 0) {
      scrollToPage(activePage - 1);
    } else if (canScrollPrev) {
      const el = trackRef.current;
      el?.scrollBy({ left: -el.clientWidth, behavior: 'smooth' });
    }
  };

  const handleNext = () => {
    if (activePage < totalPages - 1) {
      scrollToPage(activePage + 1);
    } else if (canScrollNext) {
      const el = trackRef.current;
      el?.scrollBy({ left: el.clientWidth, behavior: 'smooth' });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      handlePrev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      handleNext();
    }
  };

  const colsClass = desktopColumns === 3 ? 'pzm-carousel-cols-3' : 'pzm-carousel-cols-4';

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className="relative"
    >
      <div
        ref={trackRef}
        onScroll={handleScroll}
        tabIndex={0}
        aria-label={`${ariaLabel} slider`}
        className={`pzm-carousel-track ${colsClass} py-1.5 -my-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C59B27] rounded-lg`}
      >
        {products.map((product) => (
          <div key={product.id} className="snap-start h-full min-w-0">
            <ProductCard product={product} />
          </div>
        ))}
      </div>

      {/* Navigation Arrows & Subtle Pagination Indicators — only when multiple pages exist */}
      {totalPages > 1 && (
        <div className="mt-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-1.5 min-h-[24px]" aria-label="Carousel pagination">
            {Array.from({ length: totalPages }).map((_, idx) => {
              const isCurrent = idx === activePage;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => scrollToPage(idx)}
                  aria-label={`Go to slide ${idx + 1} of ${totalPages}`}
                  aria-current={isCurrent ? 'true' : undefined}
                  className={`h-2 rounded-full transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B] ${
                    isCurrent
                      ? 'w-6 bg-[#0B132B]'
                      : 'w-2 bg-slate-300 hover:bg-[#C59B27]'
                  }`}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={!canScrollPrev && activePage === 0}
              aria-label={`Previous ${ariaLabel}`}
              className="w-10 h-10 rounded-md border border-slate-200 bg-white text-[#0B132B] flex items-center justify-center transition-colors hover:border-[#C59B27] hover:bg-[#0B132B] hover:text-[#D9B64E] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-[#0B132B] disabled:hover:border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B]"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              disabled={!canScrollNext && activePage >= totalPages - 1}
              aria-label={`Next ${ariaLabel}`}
              className="w-10 h-10 rounded-md border border-slate-200 bg-white text-[#0B132B] flex items-center justify-center transition-colors hover:border-[#C59B27] hover:bg-[#0B132B] hover:text-[#D9B64E] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:text-[#0B132B] disabled:hover:border-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B]"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
