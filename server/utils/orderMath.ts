import crypto from 'node:crypto';
import type { OrderItem, Product, Promotion, StoreSettings } from '../../src/types/store';

export interface RequestedOrderLine {
  productId: string;
  quantity: number;
  selectedColor?: string;
}

export interface OrderCalculationResult {
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  stockUpdates: { productId: string; newStock: number; newSalesCount: number }[];
}

const MAX_ORDER_LINES = 50;
const MAX_LINE_QUANTITY = 999;

export function buildAuthoritativeOrder(params: {
  requestedItems: RequestedOrderLine[];
  products: Product[];
  storeSettings: StoreSettings;
  promotions: Promotion[];
  city: string;
  promoCode?: string;
}): OrderCalculationResult {
  if (!Array.isArray(params.requestedItems) || params.requestedItems.length === 0) {
    throw new Error('Your order must contain at least one item.');
  }
  if (params.requestedItems.length > MAX_ORDER_LINES) {
    throw new Error(`Orders cannot contain more than ${MAX_ORDER_LINES} line items.`);
  }

  // Merge duplicate product+color lines before validating stock
  const merged = new Map<string, RequestedOrderLine>();
  for (const line of params.requestedItems) {
    if (!line || typeof line !== 'object' || typeof line.productId !== 'string') {
      throw new Error('Invalid order item.');
    }
    const productId = line.productId.trim();
    if (!productId || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_LINE_QUANTITY) {
      throw new Error('Invalid product quantity requested.');
    }
    const selectedColor =
      typeof line.selectedColor === 'string'
        ? line.selectedColor.trim().slice(0, 60) || undefined
        : undefined;
    const key = `${productId}::${selectedColor ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      if (existing.quantity + line.quantity > MAX_LINE_QUANTITY) {
        throw new Error('Invalid product quantity requested.');
      }
      existing.quantity += line.quantity;
    } else {
      merged.set(key, { productId, quantity: line.quantity, selectedColor });
    }
  }

  // Aggregate total requested qty per product across color variants
  const qtyPerProduct = new Map<string, number>();
  for (const line of merged.values()) {
    qtyPerProduct.set(
      line.productId,
      (qtyPerProduct.get(line.productId) ?? 0) + line.quantity
    );
  }

  const productMap = new Map(params.products.map((p) => [p.id, p]));
  const stockUpdates: { productId: string; newStock: number; newSalesCount: number }[] = [];

  for (const [productId, totalQty] of qtyPerProduct.entries()) {
    const product = productMap.get(productId);
    if (!product) {
      throw new Error(`Product not found: ${productId}`);
    }
    if (!Number.isFinite(product.price) || product.price <= 0) {
      throw new Error(`${product.name} is temporarily unavailable for ordering.`);
    }
    if (!product.isAvailable || product.stock <= 0) {
      throw new Error(`${product.name} is currently out of stock.`);
    }
    if (totalQty > product.stock) {
      throw new Error(
        `Only ${product.stock} unit(s) of ${product.name} are available in stock.`
      );
    }
    stockUpdates.push({
      productId,
      newStock: product.stock - totalQty,
      newSalesCount: product.salesCount + totalQty,
    });
  }

  const orderItems: OrderItem[] = [];
  let subtotal = 0;

  for (const line of merged.values()) {
    const product = productMap.get(line.productId)!;
    const lineTotal = Math.round(product.price * line.quantity);
    subtotal += lineTotal;
    orderItems.push({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      productImage: product.images[0] ?? '',
      unitPrice: product.price,
      quantity: line.quantity,
      selectedColor: line.selectedColor || product.colors[0] || undefined,
      lineTotal,
    });
  }

  let discountAmount = 0;
  const trimmedCode = String(params.promoCode ?? '').trim().toUpperCase().slice(0, 40);
  if (trimmedCode) {
    const matchingPromo = params.promotions.find(
      (promo) =>
        promo.isActive &&
        promo.discountCode.trim().toUpperCase() === trimmedCode &&
        promo.discountPercent > 0
    );
    if (!matchingPromo) {
      throw new Error(`Promo code "${trimmedCode}" is invalid or inactive.`);
    }
    const pct = Math.min(80, Math.max(0, matchingPromo.discountPercent));
    discountAmount = Math.round((subtotal * pct) / 100);
  }

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const qualifiesFree =
    params.storeSettings.freeDeliveryThreshold > 0 &&
    netSubtotal >= params.storeSettings.freeDeliveryThreshold;

  const normalizedCity = String(params.city ?? '').trim().toLowerCase();
  const deliveryCharge = qualifiesFree
    ? 0
    : normalizedCity === 'dhaka'
      ? Math.max(0, Math.round(params.storeSettings.deliveryChargeDhaka))
      : Math.max(0, Math.round(params.storeSettings.deliveryChargeOutside));

  return {
    items: orderItems,
    subtotal,
    discountAmount,
    deliveryCharge,
    totalAmount: netSubtotal + deliveryCharge,
    stockUpdates,
  };
}

export function generateOrderNumber(date = new Date()): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomInt(1000, 10000);
  return `PZM-${y}${m}${d}-${suffix}`;
}

export function maskCustomerName(fullName: string): string {
  const parts = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Customer';
  if (parts.length === 1) {
    return parts[0].length <= 2 ? parts[0] : `${parts[0].slice(0, 2)}***`;
  }
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`;
}
