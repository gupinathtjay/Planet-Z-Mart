import React, { useEffect, useState } from 'react';
import { ArrowRight, Heart, Minus, Package, Plus, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateDiscountPercent, formatBDT } from '../utils/commerce';

export const QuickViewModal: React.FC = () => {
  const {
    quickViewProduct,
    setQuickViewProduct,
    addToCart,
    toggleWishlist,
    wishlistIds,
    navigate,
  } = useStore();

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    if (quickViewProduct) {
      setSelectedColor(quickViewProduct.colors[0] ?? '');
      setQuantity(1);
      setImageError(false);
    }
  }, [quickViewProduct]);

  useEffect(() => {
    if (!quickViewProduct) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setQuickViewProduct(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [quickViewProduct, setQuickViewProduct]);

  if (!quickViewProduct) return null;

  const product = quickViewProduct;
  const inStock = product.isAvailable && product.stock > 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct = calculateDiscountPercent(product.price, product.originalPrice);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) setQuickViewProduct(null);
      }}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${product.name}`}
    >
      <div className="bg-white rounded-lg max-w-3xl w-full overflow-hidden border border-slate-200 shadow-2xl grid grid-cols-1 md:grid-cols-2 relative">
        <button
          type="button"
          onClick={() => setQuickViewProduct(null)}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-10 w-9 h-9 bg-white/95 border border-slate-200 rounded-md flex items-center justify-center text-slate-700 hover:text-[#0B132B]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="bg-slate-100 aspect-[4/3] md:aspect-auto md:h-full">
          {!imageError && product.images[0] ? (
            <img
              src={product.images[0]}
              alt={product.name}
              referrerPolicy="no-referrer"
              onError={() => setImageError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-slate-400">
              <Package className="w-10 h-10 mb-2" />
              <span className="text-xs font-medium text-slate-600">{product.name}</span>
            </div>
          )}
        </div>

        <div className="p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <p className="text-xs uppercase tracking-wider text-slate-500 font-medium">
              {product.categoryName} · {inStock ? `${product.stock} in stock` : 'Out of stock'}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#0B132B] leading-tight">
              {product.name}
            </h2>
            <div className="flex items-baseline gap-2.5">
              <span className="text-xl font-bold text-[#0B132B] tabular-nums">
                {formatBDT(product.price)}
              </span>
              {product.originalPrice && product.originalPrice > product.price && (
                <span className="text-sm text-slate-400 line-through tabular-nums">
                  {formatBDT(product.originalPrice)}
                </span>
              )}
              {discountPct > 0 && (
                <span className="text-xs font-semibold text-[#9A6F08]">
                  -{discountPct}%
                </span>
              )}
            </div>
            <p className="text-sm text-slate-600 leading-relaxed">
              {product.shortDescription}
            </p>

            {product.colors.length > 0 && (
              <div className="pt-1">
                <p className="text-xs font-semibold text-slate-700 mb-1.5">
                  Finish / Color: <span className="font-normal">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                        selectedColor === color
                          ? 'border-[#0B132B] bg-[#0B132B] text-white'
                          : 'border-slate-200 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {color}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 pt-4 border-t border-slate-100">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-slate-200 rounded-md h-10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="min-w-[36px] h-full flex items-center justify-center text-slate-600 hover:text-[#0B132B] hover:bg-slate-50 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="px-3 text-sm font-mono font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock || 1, q + 1))}
                  aria-label="Increase quantity"
                  className="min-w-[36px] h-full flex items-center justify-center text-slate-600 hover:text-[#0B132B] hover:bg-slate-50 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => {
                  addToCart(product, quantity, selectedColor);
                  setQuickViewProduct(null);
                }}
                className="flex-1 h-10 px-4 bg-[#0B132B] hover:bg-[#162244] text-white text-xs font-semibold rounded-md flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-400"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label={
                  isWishlisted
                    ? `Remove ${product.name} from wishlist`
                    : `Add ${product.name} to wishlist`
                }
                aria-pressed={isWishlisted}
                className={`h-10 w-10 rounded-md border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B] ${
                  isWishlisted
                    ? 'bg-[#0B132B] text-[#D9B64E] border-[#0B132B]'
                    : 'border-slate-200 text-slate-700 hover:border-slate-400'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setQuickViewProduct(null);
                navigate(`/product/${product.slug}`);
              }}
              className="w-full py-2 text-xs font-semibold text-[#0B132B] hover:text-[#9A6F08] inline-flex items-center justify-center gap-1"
            >
              <span>View Full Specifications & Details</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
