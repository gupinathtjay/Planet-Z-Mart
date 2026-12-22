import type {
  CartItem,
  OrderStatus,
  Product,
  ProductSellerInfo,
  ProductSpecification,
  StoreSettings,
} from '../types/store';

export function sanitizeHref(raw: string | undefined | null, fallback = '/'): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  if (trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function sanitizeImageUrl(raw: string | undefined | null, fallback = ''): string {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function formatBDT(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `৳${rounded.toLocaleString('en-US')}`;
}

export function calculateDiscountPercent(
  price: number,
  originalPrice: number | null
): number {
  if (!originalPrice || originalPrice <= price || price <= 0) {
    return 0;
  }
  return Math.round(((originalPrice - price) / originalPrice) * 100);
}

export interface CartTotalsInput {
  items: Pick<CartItem, 'price' | 'originalPrice' | 'quantity'>[];
  city?: string;
  deliveryChargeDhaka: number;
  deliveryChargeOutside: number;
  freeDeliveryThreshold: number;
  promoDiscountPercent?: number;
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  savingsFromOriginal: number;
  promoDiscount: number;
  deliveryCharge: number;
  total: number;
}

export function calculateCartTotals(input: CartTotalsInput): CartTotals {
  const itemCount = input.items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  const subtotal = input.items.reduce(
    (sum, item) => sum + Math.max(0, item.price) * Math.max(0, item.quantity),
    0
  );
  const savingsFromOriginal = input.items.reduce((sum, item) => {
    if (item.originalPrice && item.originalPrice > item.price) {
      return sum + (item.originalPrice - item.price) * Math.max(0, item.quantity);
    }
    return sum;
  }, 0);

  const pct = Math.min(80, Math.max(0, input.promoDiscountPercent ?? 0));
  const promoDiscount = Math.round((subtotal * pct) / 100);
  const netSubtotal = Math.max(0, subtotal - promoDiscount);

  let deliveryCharge = 0;
  if (itemCount > 0) {
    const qualifiesFree =
      input.freeDeliveryThreshold > 0 && netSubtotal >= input.freeDeliveryThreshold;
    if (!qualifiesFree) {
      const normalizedCity = (input.city ?? 'Dhaka').trim().toLowerCase();
      deliveryCharge =
        normalizedCity === 'dhaka' || normalizedCity === ''
          ? input.deliveryChargeDhaka
          : input.deliveryChargeOutside;
    }
  }

  return {
    itemCount,
    subtotal,
    savingsFromOriginal,
    promoDiscount,
    deliveryCharge,
    total: netSubtotal + deliveryCharge,
  };
}

export type SortOption = 'featured' | 'price_asc' | 'price_desc' | 'newest' | 'popularity';

export interface CatalogFilterOptions {
  categorySlug?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  featuredOnly?: boolean;
  bestSellersOnly?: boolean;
  sortBy?: SortOption;
}

export function filterAndSortProducts(
  products: Product[],
  options: CatalogFilterOptions
): Product[] {
  const searchLower = (options.search ?? '').trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (options.categorySlug && options.categorySlug !== 'all') {
      if (options.categorySlug === 'backpacks') {
        if (
          product.categorySlug !== 'laptop-backpacks' &&
          product.categorySlug !== 'hardshell-backpacks'
        ) {
          return false;
        }
      } else if (product.categorySlug !== options.categorySlug) {
        return false;
      }
    }

    if (options.inStockOnly && (!product.isAvailable || product.stock <= 0)) {
      return false;
    }

    if (options.featuredOnly && !product.isFeatured) {
      return false;
    }

    if (options.bestSellersOnly && !product.isBestSeller) {
      return false;
    }

    if (typeof options.minPrice === 'number' && product.price < options.minPrice) {
      return false;
    }

    if (typeof options.maxPrice === 'number' && product.price > options.maxPrice) {
      return false;
    }

    if (searchLower) {
      const haystack = [
        product.name,
        product.categoryName,
        product.shortDescription,
        product.description,
        product.brand ?? '',
        product.model ?? '',
        ...product.specifications.map((s) => `${s.label} ${s.value}`),
      ]
        .join(' ')
        .toLowerCase();

      if (!haystack.includes(searchLower)) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered];
  switch (options.sortBy) {
    case 'price_asc':
      sorted.sort((a, b) => a.price - b.price);
      break;
    case 'price_desc':
      sorted.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      break;
    case 'popularity':
      sorted.sort((a, b) => b.salesCount - a.salesCount);
      break;
    case 'featured':
    default:
      sorted.sort((a, b) => {
        if (a.isFeatured !== b.isFeatured) return a.isFeatured ? -1 : 1;
        if (a.isFeatured && b.isFeatured) return a.featuredOrder - b.featuredOrder;
        return b.salesCount - a.salesCount;
      });
      break;
  }

  return sorted;
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    pending: 'Pending Review',
    confirmed: 'Confirmed',
    processing: 'Preparing Shipment',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return labels[status];
}

export const SPECIFICATION_TEMPLATES: Record<'watch' | 'bag' | 'gadget', string[]> = {
  watch: [
    'Brand',
    'Whether To Import',
    'Print Logo',
    'Processing And Customization',
    'Display Type',
    'Applicable People',
    'Style',
    'Is It Patented Source Of Goods?',
    'Waterproof',
    'Waterproof Performance',
    'Movement Type',
    'Movement Brand',
    'Movement Model',
    'Thickness',
    'Dial Diameter',
    'Bottom Type',
    'Mirror Material',
    'Buckle Style',
    'Strap Material',
    'Shape Of The Dial',
    'Case Material',
    'Origin (Domestic)',
    'Colour',
    'Year/Season Of Launch',
  ],
  bag: [
    'Brand',
    'Style',
    'Applicable People',
    'Main Material',
    'Lining Texture',
    'Laptop Compartment Size',
    'Capacity',
    'Opening Method',
    'Waterproof Performance',
    'Hardness / Shell Type',
    'Carrying System',
    'Dimensions',
    'Weight',
    'Origin (Domestic)',
    'Colour',
    'Year/Season Of Launch',
  ],
  gadget: [
    'Brand',
    'Model',
    'Connectivity',
    'Battery Capacity',
    'Charging Port',
    'Waterproof Performance',
    'Compatibility',
    'Case / Body Material',
    'Dimensions',
    'Weight',
    'Origin (Domestic)',
    'Colour',
    'Year/Season Of Launch',
  ],
};

export interface SellerInfoRow {
  label: string;
  value: string;
  isNumeric: boolean;
}

export interface ProductDetailTabsData {
  specifications: ProductSpecification[];
  galleryImages: string[];
  sellerRows: SellerInfoRow[];
}

export function resolveProductDetailTabs(
  product: Pick<Product, 'specifications' | 'images' | 'showcaseImages' | 'sellerInfo'>,
  settings?: Pick<StoreSettings, 'storeName' | 'defaultSellerInfo'> | null
): ProductDetailTabsData {
  const galleryImages =
    product.showcaseImages && product.showcaseImages.length > 0
      ? product.showcaseImages
      : product.images;

  const fallbackSeller: ProductSellerInfo = settings?.defaultSellerInfo ?? {
    sellerId: 'PZM-STORE-DHAKA',
    name: settings?.storeName || 'Planet Z Mart Official',
    storeName: settings?.storeName || 'Planet Z Mart',
    level: '4.9',
    deliveryScore: '4.8',
    itemScore: '4.9',
    serviceScore: '4.9',
  };

  const activeSeller: ProductSellerInfo = product.sellerInfo ?? fallbackSeller;

  const sellerRows: SellerInfoRow[] = [
    { label: 'Id', value: activeSeller.sellerId || fallbackSeller.sellerId, isNumeric: false },
    { label: 'Name', value: activeSeller.name || fallbackSeller.name, isNumeric: false },
    {
      label: 'Store Name',
      value: activeSeller.storeName || fallbackSeller.storeName,
      isNumeric: false,
    },
    { label: 'Level', value: activeSeller.level || fallbackSeller.level, isNumeric: true },
    {
      label: 'Delivery Score',
      value: activeSeller.deliveryScore || fallbackSeller.deliveryScore,
      isNumeric: true,
    },
    {
      label: 'Item Score',
      value: activeSeller.itemScore || fallbackSeller.itemScore,
      isNumeric: true,
    },
    {
      label: 'Service Score',
      value: activeSeller.serviceScore || fallbackSeller.serviceScore,
      isNumeric: true,
    },
  ];

  return {
    specifications: product.specifications || [],
    galleryImages: galleryImages.filter(Boolean),
    sellerRows,
  };
}
