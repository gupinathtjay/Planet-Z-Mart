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
import {
  buildAuthoritativeOrder,
  generateOrderNumber,
  maskCustomerName,
} from '../utils/orderMath';
import type { Order, OrderStatus, PaymentMethodId, PaymentStatus } from '../../src/types/store';

export const ordersRouter = Router();

function stripInternalOrderFields(order: Order): Omit<Order, 'idempotencyKey'> {
  const { idempotencyKey: _ignored, ...safeOrder } = order;
  return safeOrder;
}

ordersRouter.post('/', orderRateLimiter, optionalAuth, (req: AuthenticatedRequest, res) => {
  const body = req.body ?? {};
  const customerName = String(body.customerName ?? '').trim().slice(0, 100);
  const customerPhone = String(body.customerPhone ?? '').trim().slice(0, 32);
  const customerEmail = String(body.customerEmail ?? '').trim().toLowerCase().slice(0, 160);
  const deliveryAddress = String(body.deliveryAddress ?? '').trim().slice(0, 240);
  const city = String(body.city ?? '').trim().slice(0, 60);
  const deliveryInstructions = String(body.deliveryInstructions ?? '').trim().slice(0, 500);
  const paymentMethod = String(body.paymentMethod ?? 'cod').trim() as PaymentMethodId;
  const paymentReference = String(body.paymentReference ?? '').trim().slice(0, 80);
  const promoCode = String(body.promoCode ?? '').trim().slice(0, 40);
  const rawIdempotencyKey =
    typeof req.headers['idempotency-key'] === 'string'
      ? req.headers['idempotency-key']
      : typeof body.idempotencyKey === 'string'
        ? body.idempotencyKey
        : '';
  const idempotencyKey = rawIdempotencyKey.trim().slice(0, 100);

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

  if (idempotencyKey) {
    const existing = snapshot.orders.find(
      (o) =>
        o.idempotencyKey === idempotencyKey &&
        ((req.authUser && o.userId === req.authUser.id) ||
          o.customerEmail.toLowerCase() === customerEmail)
    );
    if (existing) {
      res.status(200).json({ order: stripInternalOrderFields(existing), deduplicated: true });
      return;
    }
  }

  const normalizedRef = paymentMethod === 'cod' ? '' : paymentReference.toUpperCase();
  if (paymentMethod !== 'cod' && paymentReference.length < 4) {
    res.status(400).json({
      error: `Please provide your ${paymentConfig.name} transaction/reference ID for manual verification.`,
    });
    return;
  }

  if (normalizedRef) {
    const duplicateRef = snapshot.orders.some(
      (o) =>
        o.orderStatus !== 'cancelled' &&
        o.paymentMethod !== 'cod' &&
        o.paymentReference.trim().toUpperCase() === normalizedRef
    );
    if (duplicateRef) {
      res.status(409).json({
        error:
          'This transaction/reference ID has already been submitted for another active order. Please verify your payment reference or contact support.',
      });
      return;
    }
  }

  let createdOrder: Order | null = null;
  let wasDuplicateIdempotency = false;
  let wasDuplicateRef = false;
  try {
    db.update((draft) => {
      if (idempotencyKey) {
        const existing = draft.orders.find(
          (o) =>
            o.idempotencyKey === idempotencyKey &&
            ((req.authUser && o.userId === req.authUser.id) ||
              o.customerEmail.toLowerCase() === customerEmail)
        );
        if (existing) {
          createdOrder = existing;
          wasDuplicateIdempotency = true;
          return;
        }
      }
      if (normalizedRef) {
        const duplicateRef = draft.orders.some(
          (o) =>
            o.orderStatus !== 'cancelled' &&
            o.paymentMethod !== 'cod' &&
            o.paymentReference.trim().toUpperCase() === normalizedRef
        );
        if (duplicateRef) {
          wasDuplicateRef = true;
          return;
        }
      }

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

      const initialPaymentStatus: PaymentStatus =
        paymentMethod === 'cod' ? 'unpaid' : 'pending_verification';
      const actor = req.authUser ? req.authUser.id : 'guest';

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
        paymentReference: paymentMethod === 'cod' ? '' : paymentReference,
        paymentStatus: initialPaymentStatus,
        orderStatus: 'pending',
        items: calc.items,
        subtotal: calc.subtotal,
        discountAmount: calc.discountAmount,
        deliveryCharge: calc.deliveryCharge,
        totalAmount: calc.totalAmount,
        ...(idempotencyKey ? { idempotencyKey } : {}),
        statusHistory: [
          {
            previousStatus: null,
            newStatus: 'pending',
            changedBy: actor,
            changedAt: nowIso,
          },
        ],
        paymentStatusHistory: [
          {
            previousStatus: null,
            newStatus: initialPaymentStatus,
            changedBy: actor,
            changedAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      draft.orders.unshift(createdOrder);
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  if (wasDuplicateRef) {
    res.status(409).json({
      error:
        'This transaction/reference ID has already been submitted for another active order. Please verify your payment reference or contact support.',
    });
    return;
  }

  if (wasDuplicateIdempotency && createdOrder) {
    res.status(200).json({ order: stripInternalOrderFields(createdOrder), deduplicated: true });
    return;
  }

  res.status(201).json({ order: stripInternalOrderFields(createdOrder!) });
});

ordersRouter.get('/my', requireAuth, (req: AuthenticatedRequest, res) => {
  const orders = db
    .read()
    .orders.filter(
      (o) =>
        o.userId === req.authUser!.id ||
        o.customerEmail.toLowerCase() === req.authUser!.email.toLowerCase()
    )
    .map((o) => stripInternalOrderFields(o));
  res.json({ orders });
});

ordersRouter.get(
  '/track/:orderNumber',
  orderRateLimiter,
  optionalAuth,
  (req: AuthenticatedRequest, res) => {
    const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase().slice(0, 40);
    const order = db
      .read()
      .orders.find((o) => o.orderNumber.toUpperCase() === orderNumber);

    if (!order) {
      res.status(404).json({ error: `No order found with tracking ID "${orderNumber}".` });
      return;
    }

    // Return full details to owner/admin, or safe masked summary for public order lookup
    const isOwnerOrAdmin =
      req.authUser &&
      (req.authUser.role === 'admin' ||
        req.authUser.id === order.userId ||
        req.authUser.email.toLowerCase() === order.customerEmail.toLowerCase());

    if (isOwnerOrAdmin) {
      res.json({ order: stripInternalOrderFields(order) });
      return;
    }

    res.json({
      order: {
        orderNumber: order.orderNumber,
        customerName: maskCustomerName(order.customerName),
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
  }
);

ordersRouter.get('/', requireAdmin, (_req, res) => {
  res.json({ orders: db.read().orders.map((o) => stripInternalOrderFields(o)) });
});

ordersRouter.patch('/:id/status', requireAdmin, (req: AuthenticatedRequest, res) => {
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

      const nextOrderStatus: OrderStatus =
        orderStatus !== undefined ? orderStatus : order.orderStatus;
      const nextPaymentStatus: PaymentStatus =
        paymentStatus !== undefined ? paymentStatus : order.paymentStatus;

      if (orderStatus !== undefined && !validOrderStatuses.includes(orderStatus)) {
        throw new Error('Invalid order status.');
      }
      if (paymentStatus !== undefined && !validPaymentStatuses.includes(paymentStatus)) {
        throw new Error('Invalid payment status.');
      }

      // Validate payment status transitions before mutating order or stock
      if (paymentStatus !== undefined && paymentStatus !== order.paymentStatus) {
        if (order.paymentStatus === 'refunded') {
          throw new Error('Refunded payment status is final and cannot be reverted.');
        }
        if (paymentStatus === 'refunded' && order.paymentStatus !== 'paid') {
          throw new Error(
            'Only paid orders can be marked as refunded (manual record only; automated refund gateway is not connected).'
          );
        }
        if (paymentStatus === 'paid' && nextOrderStatus === 'cancelled') {
          throw new Error(
            'Cannot mark a cancelled order as paid. Reopen the order first if payment was received.'
          );
        }
        if (
          paymentStatus === 'paid' &&
          order.paymentMethod !== 'cod' &&
          order.paymentReference.trim().length < 4
        ) {
          throw new Error(
            'Cannot mark a manual transfer order as paid without a transaction/reference ID.'
          );
        }
      }

      // Check stock before reopening a cancelled order
      if (order.orderStatus === 'cancelled' && nextOrderStatus !== 'cancelled') {
        for (const item of order.items) {
          const prod = draft.products.find((p) => p.id === item.productId);
          if (prod && prod.stock < item.quantity) {
            throw new Error(
              `Insufficient stock for "${prod.name}" to reopen this order (available: ${prod.stock}).`
            );
          }
        }
      }

      const nowIso = new Date().toISOString();
      const actor = req.authUser!.id;

      if (orderStatus !== undefined && orderStatus !== order.orderStatus) {
        if (orderStatus === 'cancelled' && order.orderStatus !== 'cancelled') {
          for (const item of order.items) {
            const prod = draft.products.find((p) => p.id === item.productId);
            if (prod) {
              prod.stock += item.quantity;
              prod.salesCount = Math.max(0, prod.salesCount - item.quantity);
              if (prod.stock > 0) prod.isAvailable = true;
            }
          }
        } else if (order.orderStatus === 'cancelled' && orderStatus !== 'cancelled') {
          for (const item of order.items) {
            const prod = draft.products.find((p) => p.id === item.productId);
            if (prod) {
              prod.stock -= item.quantity;
              prod.salesCount += item.quantity;
              if (prod.stock === 0) prod.isAvailable = false;
            }
          }
        }

        const prevStatus = order.orderStatus;
        order.orderStatus = orderStatus;
        order.statusHistory = [
          ...(order.statusHistory ?? []),
          {
            previousStatus: prevStatus,
            newStatus: orderStatus,
            changedBy: actor,
            changedAt: nowIso,
          },
        ];
      }

      if (paymentStatus !== undefined && paymentStatus !== order.paymentStatus) {
        const prevPayStatus = order.paymentStatus;
        order.paymentStatus = paymentStatus;
        order.paymentStatusHistory = [
          ...(order.paymentStatusHistory ?? []),
          {
            previousStatus: prevPayStatus,
            newStatus: paymentStatus,
            changedBy: actor,
            changedAt: nowIso,
          },
        ];
      }

      order.updatedAt = nowIso;
      updatedOrder = order;
    });
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
    return;
  }

  res.json({ order: stripInternalOrderFields(updatedOrder!) });
});
