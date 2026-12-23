export type UserRole = 'customer' | 'admin';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'refunded';

export type PaymentMethodId = 'cod' | 'bkash' | 'nagad' | 'bank_transfer';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  sortOrder: number;
}

export interface ProductSpecification {
  id: string;
  label: string;
  value: string;
}

export interface ProductSellerInfo {
  sellerId: string;
  name: string;
  storeName: string;
  level: string;
  deliveryScore: string;
  itemScore: string;
  serviceScore: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  categoryName: string;
  categorySlug: string;
  shortDescription: string;
  description: string;
  price: number;
  originalPrice: number | null;
  stock: number;
  isAvailable: boolean;
  isFeatured: boolean;
  featuredOrder: number;
  isBestSeller: boolean;
  salesCount: number;
  rating: number | null;
  reviewCount: number;
  isDemoData: boolean;
  images: string[];
  showcaseImages?: string[];
  specifications: ProductSpecification[];
  sellerInfo?: ProductSellerInfo | null;
  colors: string[];
  brand?: string;
  model?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  name: string;
  slug: string;
  price: number;
  originalPrice: number | null;
  image: string;
  categoryName: string;
  quantity: number;
  stock: number;
  selectedColor?: string;
}

export interface Address {
  id: string;
  userId: string;
  label: string;
  recipientName: string;
  phone: string;
  streetAddress: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
}

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
  isActive: boolean;
  wishlistProductIds: string[];
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productSlug: string;
  productImage: string;
  unitPrice: number;
  quantity: number;
  selectedColor?: string;
  lineTotal: number;
}

export interface OrderStatusHistoryEntry {
  previousStatus: OrderStatus | null;
  newStatus: OrderStatus;
  changedBy: string;
  changedAt: string;
}

export interface PaymentStatusHistoryEntry {
  previousStatus: PaymentStatus | null;
  newStatus: PaymentStatus;
  changedBy: string;
  changedAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  deliveryInstructions: string;
  paymentMethod: PaymentMethodId;
  paymentReference: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  totalAmount: number;
  idempotencyKey?: string;
  statusHistory?: OrderStatusHistoryEntry[];
  paymentStatusHistory?: PaymentStatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentMethodConfig {
  id: PaymentMethodId;
  name: string;
  description: string;
  instructions: string;
  enabled: boolean;
  isIntegratedGateway: boolean;
}

export interface Promotion {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaLink: string;
  imageUrl: string;
  discountCode: string;
  discountPercent: number;
  isActive: boolean;
}

export interface StoreSettings {
  storeName: string;
  tagline: string;
  logoText: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  announcementMessages: string[];
  deliveryChargeDhaka: number;
  deliveryChargeOutside: number;
  freeDeliveryThreshold: number;
  paymentMethods: PaymentMethodConfig[];
  socialLinks: {
    facebook: string;
    instagram: string;
    youtube: string;
  };
  policies: {
    privacy: string;
    terms: string;
    returns: string;
  };
  defaultSellerInfo?: ProductSellerInfo;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface Review {
  id: string;
  productId: string | null;
  authorName: string;
  authorLocation: string;
  rating: number;
  comment: string;
  isDemo: boolean;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  productId?: string | null;
  productName?: string | null;
  status?: 'new' | 'resolved';
  createdAt: string;
}

export interface AdminAnalytics {
  totalOrders: number;
  totalRevenue: number;
  totalCustomers: number;
  totalProducts: number;
  pendingOrders: number;
  lowStockProducts: Product[];
  bestSellingProducts: Product[];
  monthlyRevenue: { month: string; revenue: number; orders: number }[];
  categorySales: { category: string; revenue: number; units: number }[];
  orderStatusDistribution: { status: OrderStatus; count: number }[];
}
