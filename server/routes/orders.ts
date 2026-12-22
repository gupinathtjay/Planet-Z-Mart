import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../database/db';
import {
  optionalAuth,
  orderRateLimiter,
  requireAdmin,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { buildAuthoritativeOrder, generateOrderNumber } from '../utils/orderMath';
import type { Order, OrderStatus, PaymentMethodId, PaymentStatus } from '../../src/types/store';

export const ordersRouter = Router();

ordersRouter.post('/', orderRateLimiter, optionalAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const customerName = String(body.customerName ?? '').trim();
  const customerPhone = String(body.customerPhone ?? '').trim();
  const customerEmail = String(body.customerEmail ?? '').trim().toLowerCase();
  const deliveryAddress = String(body.deliveryAddress ?? '').trim();
  const city = String(body.city ?? '').trim();
  const deliveryInstructions = String(body.deliveryInstructions ?? '').trim();
  const paymentMethod = String(body.paymentMethod ?? 'cod') as PaymentMethodId;
  const paymentReference = String(body.paymentReference ?? '').trim();
  const promoCode = String(body.promoCode ?? '').trim();

  if (customerName.length < 2) {
    res.status(400).json({ error: 'Customer name is required.' });
    return;
  }
  if (customerPhone.length < 6) {
    res.status(400).json({ error: 'A valid phone number is required.' });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    res.status(400).json({ error: 'A valid email address is required.' });
    return;
  }
  if (deliveryAddress.length < 5 || city.length < 2) {
    res.status(400).json({ error: 'Complete delivery address and city are required.' });
    return;
  }

  const snapshot = db.read();
  const paymentConfig = snapshot.storeSettings.paymentMethods.find(
    (pm) => pm.id === paymentMethod && pm.enabled
  );
  if (!paymentConfig) {
    res.status(400).json({ error: 'Selected payment method is not available.' });
    return;
  }

  if (paymentMethod !== 'cod' && paymentReference.length < 4) {
    res.status(400).json({
      error: `Please provide your ${paymentConfig.name} transaction/reference ID for manual verification.`,
    });
    return;
  }

  let createdOrder: Order | null = null;
  try {
    db.update((draft) => {
      const calc = buildAuthoritativeOrder({
        requestedItems: body.items,
        products: draft.products,
        storeSettings: draft.storeSettings,
        promotions: draft.promotions,
        city,
        promoCode,
      });

      for (const update of calc.stockUpdates) {
        const prod = draft.products.find((p) => p.id === update.productId);
        if (prod) {
          prod.stock = update.newStock;
          prod.salesCount = update.newSalesCount;
          if (prod.stock === 0) {
            prod.isAvailable = false;
          }
          prod.updatedAt = new Date().toISOString();
        }
      }

      const nowIso = new Date().toISOString();
      let orderNumber = generateOrderNumber();
      while (draft.orders.some((o) => o.orderNumber === orderNumber)) {
        orderNumber = generateOrderNumber();
      }

      createdOrder = {
        id: `ord-${crypto.randomUUID()}`,
        orderNumber,
        userId: req.authUser?.id ?? null,
        customerName,
        customerEmail,
        customerPhone,
        deliveryAddress,
        city,
        deliveryInstructions,
        paymentMethod,
        paymentReference,
        paymentStatus: paymentMethod === 'cod' ? 'unpaid' : 'pending_verification',
        orderStatus: 'pending',
        items: calc.items,
        subtotal: calc.subtotal,
        discountAmount: calc.discountAmount,
        deliveryCharge: calc.deliveryCharge,
        totalAmount: calc.totalAmount,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      draft.orders.unshift(createdOrder);
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  res.status(201).json({ order: createdOrder });
});

ordersRouter.get('/my', requireAuth, (req: AuthenticatedRequest, res) => {
  const orders = db
    .read()
    .orders.filter(
      (o) =>
        o.userId === req.authUser!.id ||
        o.customerEmail.toLowerCase() === req.authUser!.email.toLowerCase()
    );
  res.json({ orders });
});

ordersRouter.get('/track/:orderNumber', optionalAuth, (req: AuthenticatedRequest, res) => {
  const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase();
  const order = db
    .read()
    .orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);

  if (!order) {
    res.status(404).json({ error: `No order found with tracking ID "${orderNumber}".` });
    return;
  }

  // Return full details to owner/admin, or safe tracking summary for public order lookup
  const isOwnerOrAdmin =
    req.authUser &&
    (req.authUser.role === 'admin' ||
      req.authUser.id === order.userId ||
      req.authUser.email.toLowerCase() === order.customerEmail.toLowerCase());

  if (isOwnerOrAdmin) {
    res.json({ order });
    return;
  }

  res.json({
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      city: order.city,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      orderStatus: order.orderStatus,
      items: order.items,
      subtotal: order.subtotal,
      discountAmount: order.discountAmount,
      deliveryCharge: order.deliveryCharge,
      totalAmount: order.totalAmount,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    },
  });
});

ordersRouter.get('/', requireAdmin, (_req, res) => {
  res.json({ orders: db.read().orders });
});

ordersRouter.patch('/:id/status', requireAdmin, (req, res) => {
  const { id } = req.params;
  const { orderStatus, paymentStatus } = req.body ?? {};

  const validOrderStatuses: OrderStatus[] = [
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
  ];
  const validPaymentStatuses: PaymentStatus[] = [
    'unpaid',
    'pending_verification',
    'paid',
    'refunded',
  ];

  let updatedOrder: Order | null = null;
  try {
    db.update((draft) => {
      const order = draft.orders.find((o) => o.id === id);
      if (!order) throw new Error('Order not found.');

      if (orderStatus !== undefined) {
        if (!validOrderStatuses.includes(orderStatus)) {
          throw new Error('Invalid order status.');
        }
        // Restock items if transitioning to cancelled from a non-cancelled state
        if (orderStatus === 'cancelled' && order.orderStatus !== 'cancelled') {
          for (const item of order.items) {
            const prod = draft.products.find((p) => p.id === item.productId);
            if (prod) {
              prod.stock += item.quantity;
              prod.salesCount = Math.max(0, prod.salesCount - item.quantity);
              if (prod.stock > 0) prod.isAvailable = true;
            }
          }
        }
        // Re-deduct stock if reopening a previously cancelled order
        if (order.orderStatus === 'cancelled' && orderStatus !== 'cancelled') {
          for (const item of order.items) {
            const prod = draft.products.find((p) => p.id === item.productId);
            if (prod && prod.stock < item.quantity) {
              throw new Error(
                `Insufficient stock for "${prod.name}" to reopen this order (available: ${prod.stock}).`
              );
            }
          }
          for (const item of order.items) {
            const prod = draft.products.find((p) => p.id === item.productId);
            if (prod) {
              prod.stock -= item.quantity;
              prod.salesCount += item.quantity;
              if (prod.stock === 0) prod.isAvailable = false;
            }
          }
        }
        order.orderStatus = orderStatus;
      }

      if (paymentStatus !== undefined) {
        if (!validPaymentStatuses.includes(paymentStatus)) {
          throw new Error('Invalid payment status.');
        }
        order.paymentStatus = paymentStatus;
      }

      order.updatedAt = new Date().toISOString();
      updatedOrder = order;
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  res.json({ order: updatedOrder });
});
