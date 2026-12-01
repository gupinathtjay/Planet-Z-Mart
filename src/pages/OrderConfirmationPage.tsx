import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package, Printer, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ordersApi } from '../services/api';
import { formatBDT, getOrderStatusLabel } from '../utils/commerce';
import type { Order } from '../types/store';

interface OrderConfirmationPageProps {
  orderNumber: string;
}

export const OrderConfirmationPage: React.FC<OrderConfirmationPageProps> = ({
  orderNumber,
}) => {
  const { navigate } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    ordersApi
      .track(orderNumber)
      .then((res) => setOrder(res.order))
      .catch((err) => setError((err as Error).message))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Loading order confirmation...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#0B132B]">
          Order Confirmation Unavailable
        </h1>
        <p className="text-sm text-slate-600">{error}</p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
        >
          Return Home
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-10 space-y-8">
        <div className="flex items-start gap-4 border-b border-slate-200 pb-6">
          <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
              Planet Z Mart Order Confirmed
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B132B]">
              Thank you, {order.customerName}
            </h1>
            <p className="text-sm text-slate-600">
              Your order ID is{' '}
              <strong className="font-mono text-[#0B132B]">{order.orderNumber}</strong> · Status:{' '}
              <strong>{getOrderStatusLabel(order.orderStatus)}</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Delivery Destination
            </p>
            <p className="font-semibold text-[#0B132B]">{order.customerName}</p>
            {order.deliveryAddress && (
              <p className="text-slate-600">{order.deliveryAddress}</p>
            )}
            <p className="text-slate-600">{order.city}</p>
            {order.customerPhone && (
              <p className="text-slate-600">{order.customerPhone}</p>
            )}
          </div>

          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Payment Summary
            </p>
            <p className="text-slate-700 capitalize">
              Method: <strong>{order.paymentMethod.replace('_', ' ')}</strong>
            </p>
            <p className="text-slate-700 capitalize">
              Payment Status: <strong>{order.paymentStatus.replace('_', ' ')}</strong>
            </p>
            {order.paymentReference && (
              <p className="text-slate-600 font-mono text-xs">
                Ref: {order.paymentReference}
              </p>
            )}
            <p className="text-slate-500 text-xs">
              Placed on {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="border-t border-b border-slate-200 py-4 divide-y divide-slate-100">
          {order.items.map((item, idx) => (
            <div key={`${item.productId}-${idx}`} className="py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                {item.productImage ? (
                  <img
                    src={item.productImage}
                    alt={item.productName}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-12 h-12 rounded bg-slate-100 border border-slate-200 flex items-center justify-center">
                    <Package className="w-5 h-5 text-slate-400" />
                  </div>
                )}
                <div>
                  <p className="text-sm font-semibold text-[#0B132B]">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    Qty {item.quantity} × {formatBDT(item.unitPrice)}
                    {item.selectedColor ? ` · ${item.selectedColor}` : ''}
                  </p>
                </div>
              </div>
              <span className="text-sm font-semibold text-[#0B132B] tabular-nums">
                {formatBDT(item.lineTotal)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-1.5 text-sm max-w-xs ml-auto">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-mono tabular-nums">{formatBDT(order.subtotal)}</span>
          </div>
          {order.discountAmount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount</span>
              <span className="font-mono tabular-nums">
                -{formatBDT(order.discountAmount)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Delivery Charge</span>
            <span className="font-mono tabular-nums">
              {order.deliveryCharge === 0 ? 'Free' : formatBDT(order.deliveryCharge)}
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-slate-200 text-base font-bold text-[#0B132B]">
            <span>Total</span>
            <span className="font-mono tabular-nums">{formatBDT(order.totalAmount)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-200 print:hidden">
          <button
            type="button"
            onClick={() => navigate(`/track-order?id=${order.orderNumber}`)}
            className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md inline-flex items-center gap-2"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Track Order Status</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-5 py-2.5 border border-slate-300 text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-2"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Receipt</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 border border-slate-300 text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-2"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Continue Shopping</span>
          </button>
        </div>
      </div>
    </div>
  );
};
