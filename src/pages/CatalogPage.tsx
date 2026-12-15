import React, { useEffect, useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCarousel } from '../components/ProductCarousel';
import { filterAndSortProducts, type SortOption } from '../utils/commerce';

export const CatalogPage: React.FC = () => {
  const { products, categories, currentPath, navigate } = useStore();

  const searchParams = useMemo(() => {
    const idx = currentPath.indexOf('?');
    return new URLSearchParams(idx >= 0 ? currentPath.slice(idx) : '');
  }, [currentPath]);

  const [categorySlug, setCategorySlug] = useState(
    searchParams.get('category') || 'all'
  );
  const [searchQuery, setSearchQuery] = useState(searchParams.get('search') || '');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [featuredOnly, setFeaturedOnly] = useState(
    searchParams.get('featured') === 'true'
  );
  const [bestSellersOnly, setBestSellersOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>(
    (searchParams.get('sort') as SortOption) || 'featured'
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setCategorySlug(searchParams.get('category') || 'all');
    setSearchQuery(searchParams.get('search') || '');
    if (searchParams.get('sort')) {
      setSortBy(searchParams.get('sort') as SortOption);
    }
    if (searchParams.get('featured') === 'true') {
      setFeaturedOnly(true);
    }
  }, [searchParams]);

  const filteredProducts = useMemo(
    () =>
      filterAndSortProducts(products, {
        categorySlug,
        search: searchQuery,
        minPrice: minPrice !== '' ? Number(minPrice) : undefined,
        maxPrice: maxPrice !== '' ? Number(maxPrice) : undefined,
        inStockOnly,
        featuredOnly,
        bestSellersOnly,
        sortBy,
      }),
    [
      products,
      categorySlug,
      searchQuery,
      minPrice,
      maxPrice,
      inStockOnly,
      featuredOnly,
      bestSellersOnly,
      sortBy,
    ]
  );

  const resetFilters = () => {
    setCategorySlug('all');
    setSearchQuery('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(false);
    setFeaturedOnly(false);
    setBestSellersOnly(false);
    setSortBy('featured');
    navigate('/shop');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <div className="border-b border-slate-200 pb-6 mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1">
            Planet Z Mart Catalog
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#0B132B]">
            {categorySlug === 'all'
              ? 'All Premium Products'
              : categorySlug === 'backpacks'
                ? 'Laptop & HardShell Backpacks'
                : categories.find((c) => c.slug === categorySlug)?.name || 'Catalog'}
          </h1>
          <p className="text-sm text-slate-600 mt-1 tabular-nums">
            Showing {filteredProducts.length} product
            {filteredProducts.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((o) => !o)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2.5 border border-slate-300 bg-white rounded-md text-xs font-semibold text-[#0B132B]"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
          </button>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <span>Sort by</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-md text-xs font-semibold text-[#0B132B] focus:outline-none focus:ring-2 focus:ring-[#0B132B]"
            >
              <option value="featured">Featured Order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
              <option value="popularity">Popularity</option>
            </select>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Filters */}
        <aside
          className={`lg:col-span-3 space-y-6 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0B132B]">Filter Catalog</h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-medium text-[#9A6F08] hover:underline"
              >
                Reset all
              </button>
            </div>

            {/* Search */}
            <div>
              <label
                htmlFor="catalog-search"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Keyword Search
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="catalog-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Name, brand, spec..."
                  className="w-full pl-9 pr-8 py-2 border border-slate-300 rounded-md text-xs text-[#0B132B] focus:outline-none focus:ring-2 focus:ring-[#0B132B]"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#0B132B]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Category */}
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">Category</p>
              <div className="space-y-1">
                {[
                  { slug: 'all', name: 'All Categories' },
                  ...categories.map((c) => ({ slug: c.slug, name: c.name })),
                  { slug: 'backpacks', name: 'All Backpacks' },
                ].map((cat) => (
                  <button
                    key={cat.slug}
                    type="button"
                    onClick={() => setCategorySlug(cat.slug)}
                    className={`w-full text-left px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                      categorySlug === cat.slug
                        ? 'bg-[#0B132B] text-white'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Price Range */}
            <div>
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Price Range (BDT)
              </p>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min={0}
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="Min ৳"
                  aria-label="Minimum price"
                  className="px-2.5 py-2 border border-slate-300 rounded-md text-xs tabular-nums"
                />
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max ৳"
                  aria-label="Maximum price"
                  className="px-2.5 py-2 border border-slate-300 rounded-md text-xs tabular-nums"
                />
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-2.5 pt-2 border-t border-slate-100">
              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inStockOnly}
                  onChange={(e) => setInStockOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#0B132B]"
                />
                <span>In Stock Only</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featuredOnly}
                  onChange={(e) => setFeaturedOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#0B132B]"
                />
                <span>Featured Products</span>
              </label>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bestSellersOnly}
                  onChange={(e) => setBestSellersOnly(e.target.checked)}
                  className="rounded border-slate-300 text-[#0B132B]"
                />
                <span>Best Sellers</span>
              </label>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-12 text-center space-y-3">
              <h2 className="text-lg font-semibold text-[#0B132B]">
                {products.length === 0
                  ? 'No products in catalog yet'
                  : 'No products match your filters'}
              </h2>
              <p className="text-sm text-slate-500">
                {products.length === 0
                  ? 'Store administrators can add products from the Admin Dashboard.'
                  : 'Try clearing a price limit or switching categories.'}
              </p>
              {products.length > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
                >
                  View All Products
                </button>
              )}
            </div>
          ) : (
            <ProductCarousel
              products={filteredProducts}
              ariaLabel="Catalog Products"
              desktopColumns={3}
              resetKey={`${categorySlug}-${searchQuery}-${minPrice}-${maxPrice}-${inStockOnly}-${featuredOnly}-${bestSellersOnly}-${sortBy}`}
            />
          )}
        </div>
      </div>
    </div>
  );
};
