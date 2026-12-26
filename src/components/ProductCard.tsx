import React, { useState } from 'react';
import { Eye, Heart, Package, ShoppingBag, Star } from 'lucide-react';
import type { Product } from '../types/store';
import { calculateDiscountPercent, formatBDT } from '../utils/commerce';
import { useStore } from '../context/StoreContext';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const { navigate, addToCart, toggleWishlist, wishlistIds, setQuickViewProduct } =
    useStore();
  const [imageError, setImageError] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct = calculateDiscountPercent(product.price, product.originalPrice);
  const inStock = product.isAvailable && product.stock > 0;

  let markerText = '';
  if (!inStock) {
    markerText = 'Out of Stock';
  } else if (product.isFeatured) {
    markerText = 'Featured';
  } else if (product.isBestSeller) {
    markerText = 'Best Seller';
  }

  return (
    <article className="group h-full bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Image Surface */}
      <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="block w-full h-full"
          aria-label={`View ${product.name}`}
        >
          {!imageError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-slate-100 to-slate-200 flex flex-col items-center justify-center p-4 text-center">
              <Package className="w-8 h-8 text-slate-400 mb-2" />
              <span className="text-xs font-medium text-slate-600">{product.name}</span>
            </div>
          )}
        </a>

        {/* Single crisp corner label — zero pill spam */}
        {markerText && (
          <span
            className={`absolute top-3 left-3 px-2.5 py-1 text-[11px] font-semibold tracking-wide uppercase ${
              !inStock
                ? 'bg-slate-900/85 text-white'
                : 'bg-[#0B132B]/90 text-[#E5C76B]'
            }`}
          >
            {markerText}
          </span>
        )}

        {/* Quick Actions */}
        <div className="absolute top-3 right-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              isWishlisted
                ? `Remove ${product.name} from wishlist`
                : `Add ${product.name} to wishlist`
            }
            className={`w-9 h-9 rounded-md flex items-center justify-center border transition-colors ${
              isWishlisted
                ? 'bg-[#0B132B] text-[#D9B64E] border-[#0B132B]'
                : 'bg-white/95 text-slate-700 border-slate-200 hover:text-[#0B132B] hover:bg-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-9 h-9 rounded-md bg-white/95 text-slate-700 border border-slate-200 hover:text-[#0B132B] hover:bg-white flex items-center justify-center transition-colors"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Product Body */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-wider text-slate-500 font-medium mb-1.5">
            <span className="truncate">{product.categoryName}</span>
            {product.reviewCount > 0 && product.rating !== null && (
              <span className="inline-flex items-center gap-1 text-[#9A6F08] shrink-0">
                <Star className="w-3 h-3 fill-current" />
                <span className="tabular-nums">
                  {product.rating.toFixed(1)} ({product.reviewCount})
                </span>
              </span>
            )}
          </div>

          <h3 className="text-base font-semibold text-[#0B132B] leading-snug mb-1 min-h-[2.75rem]">
            <a
              href={`/product/${product.slug}`}
              onClick={(e) => {
                e.preventDefault();
                navigate(`/product/${product.slug}`);
              }}
              title={product.name}
              className="hover:text-[#9A6F08] transition-colors line-clamp-2"
            >
              {product.name}
            </a>
          </h3>

          <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
            {product.shortDescription}
          </p>
        </div>

        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="text-base font-bold text-[#0B132B] tabular-nums">
                {formatBDT(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-xs text-slate-400 line-through tabular-nums">
                  {formatBDT(product.originalPrice)}
                </span>
              )}
            </div>
            {discountPct > 0 && (
              <span className="text-xs font-semibold text-[#9A6F08] tabular-nums">
                Save {discountPct}%
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!inStock}
            onClick={() => addToCart(product, 1)}
            className={`w-full py-2.5 px-4 rounded-md text-xs font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap min-h-[40px] ${
              inStock
                ? 'bg-[#0B132B] text-white hover:bg-[#162244]'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>{inStock ? 'Add to Cart' : 'Currently Unavailable'}</span>
          </button>
        </div>
      </div>
    </article>
  );
};
