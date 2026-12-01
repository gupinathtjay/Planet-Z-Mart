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

  // Merge duplicate product+color lines before validating stock
  const merged = new Map<string, RequestedOrderLine>();
  for (const line of params.requestedItems) {
    if (!line.productId || !Number.isInteger(line.quantity) || line.quantity < 1) {
      throw new Error('Invalid product quantity requested.');
    }
    const key = `${line.productId}::${line.selectedColor ?? ''}`;
    const existing = merged.get(key);
    if (existing) {
      existing.quantity += line.quantity;
    } else {
      merged.set(key, { ...line });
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
    const lineTotal = product.price * line.quantity;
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
  const trimmedCode = (params.promoCode ?? '').trim().toUpperCase();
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

  const normalizedCity = params.city.trim().toLowerCase();
  const deliveryCharge = qualifiesFree
    ? 0
    : normalizedCity === 'dhaka'
      ? params.storeSettings.deliveryChargeDhaka
      : params.storeSettings.deliveryChargeOutside;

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
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `PZM-${y}${m}${d}-${suffix}`;
}
