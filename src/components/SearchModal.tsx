import React, { useEffect, useState } from 'react';
import { ArrowRight, Package, Search, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { filterAndSortProducts, formatBDT } from '../utils/commerce';

export const SearchModal: React.FC = () => {
  const { isSearchOpen, setIsSearchOpen, products, navigate } = useStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!isSearchOpen) {
      setQuery('');
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSearchOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const matches = query.trim()
    ? filterAndSortProducts(products, { search: query }).slice(0, 6)
    : products.filter((p) => p.isFeatured).slice(0, 4);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSearchOpen(false);
    navigate(`/shop${query.trim() ? `?search=${encodeURIComponent(query.trim())}` : ''}`);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsSearchOpen(false);
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-start justify-center pt-16 px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Search Products"
    >
      <div className="w-full max-w-2xl bg-white rounded-lg shadow-2xl border border-slate-200 overflow-hidden">
        <form onSubmit={handleSubmit} className="flex items-center px-4 py-3 border-b border-slate-200 gap-3">
          <Search className="w-5 h-5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search watches, ANC earbuds, laptop backpacks..."
            aria-label="Search query"
            className="flex-1 text-sm text-[#0B132B] placeholder:text-slate-400 focus:outline-none py-1.5"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-slate-500 hover:text-[#0B132B]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsSearchOpen(false)}
            aria-label="Close search"
            className="p-1.5 text-slate-500 hover:text-[#0B132B] rounded-md"
          >
            <X className="w-5 h-5" />
          </button>
        </form>

        <div className="p-4 max-h-[65vh] overflow-y-auto">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-3">
            {query.trim() ? `Results for "${query}"` : 'Featured Suggestions'}
          </p>

          {matches.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              {products.length === 0 && !query.trim()
                ? 'Catalog arrivals are being updated. Check back soon.'
                : 'No matching products found. Try searching by category or material.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {matches.map((product) => (
                <a
                  key={product.id}
                  href={`/product/${product.slug}`}
                  onClick={(e) => {
                    e.preventDefault();
                    setIsSearchOpen(false);
                    navigate(`/product/${product.slug}`);
                  }}
                  className="flex items-center gap-4 py-2.5 hover:bg-slate-50 px-2 rounded-md transition-colors"
                >
                  {product.images[0] ? (
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 object-cover rounded border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                      <Package className="w-5 h-5 text-slate-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[#0B132B] truncate">
                      {product.name}
                    </p>
                    <p className="text-xs text-slate-500">{product.categoryName}</p>
                  </div>
                  <span className="text-sm font-bold text-[#0B132B] tabular-nums shrink-0">
                    {formatBDT(product.price)}
                  </span>
                </a>
              ))}
            </div>
          )}

          <div className="mt-4 pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="button"
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B132B] hover:text-[#9A6F08]"
            >
              <span>View all results in catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
