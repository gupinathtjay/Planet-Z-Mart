import React, { useEffect, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ordersApi } from '../services/api';
import { formatBDT, getOrderStatusLabel } from '../utils/commerce';
import type { Order, OrderStatus } from '../types/store';

const STEPS: OrderStatus[] = [
  'pending',
  'confirmed',
  'processing',
  'shipped',
  'delivered',
];

export const OrderTrackingPage: React.FC = () => {
  const { currentPath } = useStore();
  const initialId = (() => {
    const idx = currentPath.indexOf('?');
    if (idx < 0) return '';
    return new URLSearchParams(currentPath.slice(idx)).get('id') || '';
  })();

  const [queryId, setQueryId] = useState(initialId);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lookupOrder = async (targetId: string) => {
    const clean = targetId.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    try {
      const res = await ordersApi.track(clean);
      setOrder(res.order);
    } catch (err) {
      setOrder(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      lookupOrder(initialId);
    }
  }, [initialId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupOrder(queryId);
  };

  const activeStepIndex = order ? STEPS.indexOf(order.orderStatus) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="text-center space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
          Planet Z Mart Fulfillment
        </p>
        <h1 className="font-display text-3xl font-bold text-[#0B132B]">
          Track Your Order
        </h1>
        <p className="text-sm text-slate-600">
          Enter your Planet Z Mart Order ID from your order confirmation receipt
          {import.meta.env.DEV && (
            <>
              {' '}(for example,{' '}
              <button
                type="button"
                onClick={() => {
                  setQueryId('PZM-20261028-1042');
                  lookupOrder('PZM-20261028-1042');
                }}
                className="font-mono text-[#0B132B] underline"
              >
                PZM-20261028-1042
              </button>
              )
            </>
          )}{' '}
          to inspect real-time order progress.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            required
            value={queryId}
            onChange={(e) => setQueryId(e.target.value)}
            placeholder="Enter Order ID (e.g. PZM-20261117-1234)"
            aria-label="Order tracking ID"
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-300 rounded-md text-sm font-mono uppercase"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-3 bg-[#0B132B] hover:bg-[#162244] text-white text-sm font-semibold rounded-md whitespace-nowrap"
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 text-sm rounded-md">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <p className="text-xs text-slate-500">Order Reference</p>
              <h2 className="font-mono text-lg font-bold text-[#0B132B]">
                {order.orderNumber}
              </h2>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Current Status</p>
              <p className="text-sm font-bold text-[#9A6F08]">
                {getOrderStatusLabel(order.orderStatus)}
              </p>
            </div>
          </div>

          {order.orderStatus === 'cancelled' ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-md text-sm text-red-700">
              This order has been cancelled. Contact support if you need assistance.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {STEPS.map((step, index) => {
                const completed = activeStepIndex >= index;
                return (
                  <div
                    key={step}
                    className={`p-3 rounded-md border text-xs ${
                      completed
                        ? 'border-[#0B132B] bg-[#0B132B] text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-500'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-mono">0{index + 1}</span>
                      {completed && <Check className="w-3.5 h-3.5 text-[#D9B64E]" />}
                    </div>
                    <p className="font-semibold">{getOrderStatusLabel(step)}</p>
                  </div>
                );
              })}
            </div>
          )}

          <div className="border-t border-slate-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Recipient</span>
              <span className="font-medium text-[#0B132B]">
                {order.customerName} ({order.city})
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Items</span>
              <span className="font-mono tabular-nums text-[#0B132B]">
                {order.items.reduce((s, i) => s + i.quantity, 0)}
              </span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Total Payable</span>
              <span className="font-mono font-bold tabular-nums text-[#0B132B]">
                {formatBDT(order.totalAmount)}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
