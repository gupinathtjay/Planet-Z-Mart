import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Tag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ordersApi, storeApi } from '../services/api';
import { calculateCartTotals, formatBDT } from '../utils/commerce';
import type { PaymentMethodId } from '../types/store';

export const CheckoutPage: React.FC = () => {
  const {
    cart,
    settings,
    user,
    addresses,
    clearCart,
    navigate,
    refreshStoreData,
    showToast,
  } = useStore();

  const defaultAddr = addresses.find((a) => a.isDefault) || addresses[0];

  const [customerName, setCustomerName] = useState(
    defaultAddr?.recipientName || user?.name || ''
  );
  const [customerPhone, setCustomerPhone] = useState(
    defaultAddr?.phone || user?.phone || ''
  );
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [deliveryAddress, setDeliveryAddress] = useState(
    defaultAddr?.streetAddress || ''
  );
  const [city, setCity] = useState(defaultAddr?.city || 'Dhaka');
  const [deliveryInstructions, setDeliveryInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('cod');
  const [paymentReference, setPaymentReference] = useState('');

  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<{
    code: string;
    discountPercent: number;
  } | null>(null);
  const [promoError, setPromoError] = useState<string | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idempotencyKeyRef = useRef<string>(
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `ordkey-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    if (user && !customerEmail) setCustomerEmail(user.email);
    if (user && !customerName) setCustomerName(user.name);
    if (user && !customerPhone) setCustomerPhone(user.phone);
  }, [user, customerEmail, customerName, customerPhone]);

  const enabledPayments = (settings?.paymentMethods ?? []).filter((pm) => pm.enabled);
  const selectedPaymentObj = enabledPayments.find((pm) => pm.id === paymentMethod);

  useEffect(() => {
    if (enabledPayments.length > 0 && !enabledPayments.some((pm) => pm.id === paymentMethod)) {
      setPaymentMethod(enabledPayments[0].id);
    }
  }, [enabledPayments, paymentMethod]);

  const totals = calculateCartTotals({
    items: cart,
    city,
    deliveryChargeDhaka: settings?.deliveryChargeDhaka ?? 80,
    deliveryChargeOutside: settings?.deliveryChargeOutside ?? 150,
    freeDeliveryThreshold: settings?.freeDeliveryThreshold ?? 5000,
    promoDiscountPercent: appliedPromo?.discountPercent ?? 0,
  });

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B132B]">
          Your Cart is Empty
        </h1>
        <p className="text-sm text-slate-600">
          Add items from the Planet Z Mart collection before proceeding to checkout.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#0B132B] text-white text-sm font-semibold rounded-md"
        >
          Browse Products
        </button>
      </div>
    );
  }

  const handleApplyPromo = async () => {
    setPromoError(null);
    try {
      const res = await storeApi.validatePromo(promoInput.trim());
      setAppliedPromo({ code: res.code, discountPercent: res.discountPercent });
      showToast(`Promo ${res.code} applied (${res.discountPercent}% off).`);
    } catch (err) {
      setAppliedPromo(null);
      setPromoError((err as Error).message);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await ordersApi.create(
        {
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress,
          city,
          deliveryInstructions,
          paymentMethod,
          paymentReference: paymentMethod === 'cod' ? '' : paymentReference,
          promoCode: appliedPromo?.code,
          items: cart.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            selectedColor: item.selectedColor,
          })),
        },
        idempotencyKeyRef.current
      );

      clearCart();
      idempotencyKeyRef.current =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ordkey-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      await refreshStoreData();
      navigate(`/order-confirmation/${res.order.orderNumber}`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
      <button
        type="button"
        onClick={() => navigate('/shop')}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B132B] mb-6"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Continue Shopping</span>
      </button>

      <h1 className="font-display text-3xl font-bold text-[#0B132B] mb-8">
        Secure Checkout
      </h1>

      <form
        onSubmit={handleSubmitOrder}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        {/* Left: Customer & Delivery + Payment */}
        <div className="lg:col-span-7 space-y-6">
          {addresses.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Use Saved Address
              </p>
              <div className="flex flex-wrap gap-2">
                {addresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => {
                      setCustomerName(addr.recipientName);
                      setCustomerPhone(addr.phone);
                      setDeliveryAddress(addr.streetAddress);
                      setCity(addr.city);
                    }}
                    className="px-3 py-2 text-xs font-medium border border-slate-300 rounded-md hover:border-[#0B132B]"
                  >
                    {addr.label} — {addr.city}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <h2 className="text-lg font-bold text-[#0B132B]">
              1. Customer &amp; Delivery Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="checkout-name"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Full Name *
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tariq Rahman"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-phone"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Phone Number *
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-email"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Email Address *
              </label>
              <input
                id="checkout-email"
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label
                  htmlFor="checkout-address"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Street / Delivery Address *
                </label>
                <input
                  id="checkout-address"
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House, Road, Block / Area"
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="checkout-city"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  City *
                </label>
                <select
                  id="checkout-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-slate-300 rounded-md text-sm bg-white"
                >
                  <option value="Dhaka">Dhaka</option>
                  <option value="Chattogram">Chattogram</option>
                  <option value="Sylhet">Sylhet</option>
                  <option value="Rajshahi">Rajshahi</option>
                  <option value="Khulna">Khulna</option>
                  <option value="Barishal">Barishal</option>
                  <option value="Rangpur">Rangpur</option>
                  <option value="Mymensingh">Mymensingh</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="checkout-instructions"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Additional Delivery Instructions (Optional)
              </label>
              <textarea
                id="checkout-instructions"
                rows={2}
                maxLength={500}
                value={deliveryInstructions}
                onChange={(e) => setDeliveryInstructions(e.target.value)}
                placeholder="Preferred time window, gate note, or landmark"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#0B132B]">
              2. Payment Method (Bangladesh)
            </h2>
            <p className="text-xs text-slate-500">
              Cash on Delivery and manual payment verification workflows are active. Online automated payment gateways are not connected at this time.
            </p>

            <div className="space-y-3">
              {enabledPayments.map((pm) => (
                <label
                  key={pm.id}
                  className={`block p-4 rounded-md border cursor-pointer transition-colors ${
                    paymentMethod === pm.id
                      ? 'border-[#0B132B] bg-slate-50'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={pm.id}
                      checked={paymentMethod === pm.id}
                      onChange={() => setPaymentMethod(pm.id)}
                      className="mt-1"
                    />
                    <div className="space-y-1">
                      <span className="text-sm font-semibold text-[#0B132B] block">
                        {pm.name}
                      </span>
                      <span className="text-xs text-slate-600 block">
                        {pm.description}
                      </span>
                    </div>
                  </div>
                </label>
              ))}
            </div>

            {selectedPaymentObj && paymentMethod !== 'cod' && (
              <div className="p-4 bg-amber-50/70 border border-[#C59B27]/40 rounded-md space-y-3">
                <p className="text-xs text-[#0B132B] leading-relaxed">
                  {selectedPaymentObj.instructions}
                </p>
                <div>
                  <label
                    htmlFor="payment-ref"
                    className="block text-xs font-semibold text-[#0B132B] mb-1"
                  >
                    Transaction / Reference ID *
                  </label>
                  <input
                    id="payment-ref"
                    type="text"
                    required
                    maxLength={80}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Enter TrxID or Bank Reference"
                    className="w-full px-3.5 py-2 bg-white border border-slate-300 rounded-md text-sm font-mono"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Summary */}
        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-lg font-bold text-[#0B132B]">Order Summary</h2>

          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div
                key={`${item.productId}::${item.selectedColor ?? ''}`}
                className="py-3 flex items-center gap-3"
              >
                <img
                  src={item.image}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-14 object-cover rounded border border-slate-200 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-[#0B132B] truncate">
                    {item.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    Qty {item.quantity}
                    {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                  </p>
                </div>
                <span className="text-sm font-semibold text-[#0B132B] tabular-nums">
                  {formatBDT(item.price * item.quantity)}
                </span>
              </div>
            ))}
          </div>

          {/* Promo Code */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <label
              htmlFor="checkout-promo"
              className="block text-xs font-semibold text-slate-700"
            >
              Promo Code
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="checkout-promo"
                  type="text"
                  value={promoInput}
                  onChange={(e) => setPromoInput(e.target.value)}
                  placeholder="e.g. ELEVATE10"
                  className="w-full pl-8 pr-3 py-2 border border-slate-300 rounded-md text-xs uppercase font-mono"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyPromo}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-[#0B132B] text-xs font-semibold rounded-md"
              >
                Apply
              </button>
            </div>
            {appliedPromo && (
              <p className="text-xs text-emerald-700 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>
                  {appliedPromo.code} applied ({appliedPromo.discountPercent}% off)
                </span>
              </p>
            )}
            {promoError && <p className="text-xs text-red-600">{promoError}</p>}
          </div>

          {/* Totals */}
          <div className="pt-3 border-t border-slate-200 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal ({totals.itemCount} items)</span>
              <span className="font-mono tabular-nums text-[#0B132B]">
                {formatBDT(totals.subtotal)}
              </span>
            </div>
            {totals.promoDiscount > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Promo Discount</span>
                <span className="font-mono tabular-nums">
                  -{formatBDT(totals.promoDiscount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Delivery Charge ({city})</span>
              <span className="font-mono tabular-nums">
                {totals.deliveryCharge === 0 ? 'Free' : formatBDT(totals.deliveryCharge)}
              </span>
            </div>
            <div className="flex justify-between pt-3 border-t border-slate-200 text-base font-bold text-[#0B132B]">
              <span>Final Payable Amount</span>
              <span className="font-mono tabular-nums">{formatBDT(totals.total)}</span>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 px-5 bg-[#0B132B] hover:bg-[#162244] text-white text-sm font-bold rounded-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Lock className="w-4 h-4 text-[#D9B64E]" />
            <span>{submitting ? 'Placing Order...' : 'Place Order'}</span>
          </button>

          <p className="text-[11px] text-slate-500 leading-relaxed text-center">
            By placing an order, you acknowledge our{' '}
            <button
              type="button"
              onClick={() => navigate('/policies/terms')}
              className="underline hover:text-[#0B132B]"
            >
              Terms &amp; Conditions
            </button>
            ,{' '}
            <button
              type="button"
              onClick={() => navigate('/policies/privacy')}
              className="underline hover:text-[#0B132B]"
            >
              Privacy Policy
            </button>
            , and{' '}
            <button
              type="button"
              onClick={() => navigate('/policies/returns')}
              className="underline hover:text-[#0B132B]"
            >
              Return &amp; Refund Policy (Coming soon)
            </button>
            .
          </p>
        </aside>
      </form>
    </div>
  );
};
