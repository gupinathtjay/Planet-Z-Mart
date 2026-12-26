import React, { useEffect } from 'react';
import { ArrowRight, Minus, Package, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateCartTotals, formatBDT } from '../utils/commerce';

export const CartDrawer: React.FC = () => {
  const {
    cart,
    isCartOpen,
    setIsCartOpen,
    settings,
    updateCartQuantity,
    removeFromCart,
    navigate,
  } = useStore();

  useEffect(() => {
    if (!isCartOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsCartOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartOpen, setIsCartOpen]);

  if (!isCartOpen) return null;

  const totals = calculateCartTotals({
    items: cart,
    city: 'Dhaka',
    deliveryChargeDhaka: settings?.deliveryChargeDhaka ?? 80,
    deliveryChargeOutside: settings?.deliveryChargeOutside ?? 150,
    freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? 5000,
  });

  const freeThreshold = settings?.freeDeliveryThreshold ?? 5000;
  const remainingForFree = Math.max(0, freeThreshold - totals.subtotal);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Cart"
    >
      <div
        className="flex-1"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />
      <aside className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-slate-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#0B132B]" />
            <h2 className="text-lg font-semibold text-[#0B132B]">
              Shopping Cart{' '}
              <span className="text-sm font-mono text-slate-500 tabular-nums">
                ({totals.itemCount})
              </span>
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close shopping cart"
            className="p-2 text-slate-500 hover:text-[#0B132B] rounded-md hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mb-4">
              <ShoppingBag className="w-6 h-6 text-slate-400" />
            </div>
            <h3 className="text-base font-semibold text-[#0B132B] mb-1">
              Your cart is empty
            </h3>
            <p className="text-sm text-slate-500 mb-6 max-w-xs">
              Explore Planet Z Mart curated gadgets, imported watches, and backpacks.
            </p>
            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                navigate('/shop');
              }}
              className="px-5 py-2.5 bg-[#0B132B] text-white text-sm font-semibold rounded-md hover:bg-[#162244] transition-colors"
            >
              Explore Collection
            </button>
          </div>
        ) : (
          <>
            {freeThreshold > 0 && (
              <div className="px-6 py-2.5 bg-slate-50 border-b border-slate-200 text-xs text-slate-700">
                {remainingForFree === 0 ? (
                  <span className="font-medium text-[#0B132B]">
                    Your order qualifies for complimentary standard delivery.
                  </span>
                ) : (
                  <span>
                    Add{' '}
                    <strong className="font-semibold tabular-nums text-[#0B132B]">
                      {formatBDT(remainingForFree)}
                    </strong>{' '}
                    more for complimentary delivery.
                  </span>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 px-6">
              {cart.map((item) => (
                <div
                  key={`${item.productId}::${item.selectedColor ?? ''}`}
                  className="py-4 flex gap-4"
                >
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-20 h-20 object-cover rounded-md bg-slate-100 border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                      <Package className="w-6 h-6 text-slate-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          setIsCartOpen(false);
                          navigate(`/product/${item.slug}`);
                        }}
                        className="text-sm font-semibold text-[#0B132B] hover:text-[#9A6F08] truncate"
                      >
                        {item.name}
                      </a>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.productId, item.selectedColor)}
                        aria-label={`Remove ${item.name}`}
                        className="text-slate-400 hover:text-red-600 min-w-[32px] min-h-[32px] flex items-center justify-center rounded-md hover:bg-red-50 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-xs text-slate-500 mt-0.5">
                      {item.categoryName}
                      {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                    </p>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-slate-200 rounded-md overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQuantity(
                              item.productId,
                              item.selectedColor,
                              item.quantity - 1
                            )
                          }
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-600 hover:text-[#0B132B] hover:bg-slate-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B]"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.stock}
                          onClick={() =>
                            updateCartQuantity(
                              item.productId,
                              item.selectedColor,
                              item.quantity + 1
                            )
                          }
                          aria-label={`Increase quantity of ${item.name}`}
                          className="min-w-[32px] min-h-[32px] flex items-center justify-center text-slate-600 hover:text-[#0B132B] hover:bg-slate-50 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B]"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <span className="text-sm font-bold text-[#0B132B] tabular-nums">
                        {formatBDT(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="p-6 border-t border-slate-200 bg-slate-50 space-y-3">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#0B132B]">
                    {formatBDT(totals.subtotal)}
                  </span>
                </div>
                {totals.savingsFromOriginal > 0 && (
                  <div className="flex justify-between text-[#9A6F08]">
                    <span>Catalog Savings</span>
                    <span className="font-mono tabular-nums">
                      -{formatBDT(totals.savingsFromOriginal)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>Estimated Delivery (Dhaka)</span>
                  <span className="font-mono tabular-nums">
                    {totals.deliveryCharge === 0
                      ? 'Free'
                      : formatBDT(totals.deliveryCharge)}
                  </span>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-[#0B132B]">
                  <span>Estimated Total</span>
                  <span className="font-mono tabular-nums">{formatBDT(totals.total)}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsCartOpen(false);
                  navigate('/checkout');
                }}
                className="w-full py-3 px-4 bg-[#0B132B] hover:bg-[#162244] text-white text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors"
              >
                <span>Proceed to Checkout</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="w-full py-2.5 px-4 border border-slate-300 bg-white hover:bg-slate-50 text-[#0B132B] text-xs font-semibold rounded-md transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
};
