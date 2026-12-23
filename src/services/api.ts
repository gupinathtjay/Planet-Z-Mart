import type {
  Address,
  AdminAnalytics,
  Category,
  ContactMessage,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  Promotion,
  Review,
  StoreSettings,
  User,
} from '../types/store';
import type { ExtractedProductDraft } from '../utils/productImport';

const TOKEN_KEY = 'pzm_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota issues
  }
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const storeApi = {
  bootstrap: () =>
    apiRequest<{
      settings: StoreSettings;
      categories: Category[];
      promotions: Promotion[];
      testimonials: Review[];
    }>('/api/store/bootstrap'),

  validatePromo: (code: string) =>
    apiRequest<{ code: string; discountPercent: number; title: string }>(
      '/api/store/validate-promo',
      { method: 'POST', body: JSON.stringify({ code }) }
    ),

  subscribeNewsletter: (email: string) =>
    apiRequest<{ message: string }>('/api/store/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  sendContactMessage: (payload: {
    name: string;
    email: string;
    subject: string;
    message: string;
    productId?: string | null;
    productName?: string | null;
  }) =>
    apiRequest<{ message: string }>('/api/store/contact', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const productsApi = {
  list: (params?: Record<string, string>) => {
    const qs = params ? new URLSearchParams(params).toString() : '';
    return apiRequest<{ products: Product[] }>(`/api/products${qs ? `?${qs}` : ''}`);
  },
  getBySlugOrId: (slugOrId: string) =>
    apiRequest<{ product: Product; related: Product[]; reviews: Review[] }>(
      `/api/products/${encodeURIComponent(slugOrId)}`
    ),
  submitReview: (
    productId: string,
    payload: { authorName?: string; rating: number; comment: string }
  ) =>
    apiRequest<{ review: Review; product: Product }>(
      `/api/products/${encodeURIComponent(productId)}/reviews`,
      { method: 'POST', body: JSON.stringify(payload) }
    ),
  create: (payload: Partial<Product>) =>
    apiRequest<{ product: Product }>('/api/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  update: (id: string, payload: Partial<Product>) =>
    apiRequest<{ product: Product }>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  remove: (id: string) =>
    apiRequest<{ success: boolean }>(`/api/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  uploadImage: (file: File) => {
    const formData = new FormData();
    formData.append('image', file);
    return apiRequest<{ url: string }>('/api/products/upload-image', {
      method: 'POST',
      body: formData,
    });
  },
  createCategory: (payload: { name: string; description: string; imageUrl?: string }) =>
    apiRequest<{ category: Category }>('/api/products/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export const authApi = {
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    apiRequest<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => apiRequest<{ user: User; addresses: Address[] }>('/api/auth/me'),
  updateProfile: (payload: {
    name: string;
    phone: string;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    apiRequest<{ user: User }>('/api/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  toggleWishlist: (productId: string) =>
    apiRequest<{ wishlistProductIds: string[] }>(
      `/api/auth/wishlist/${encodeURIComponent(productId)}`,
      { method: 'POST' }
    ),
  addAddress: (payload: Omit<Address, 'id' | 'userId'>) =>
    apiRequest<{ address: Address; addresses: Address[] }>('/api/auth/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteAddress: (id: string) =>
    apiRequest<{ addresses: Address[] }>(
      `/api/auth/addresses/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
};

export const ordersApi = {
  create: (
    payload: {
      customerName: string;
      customerPhone: string;
      customerEmail: string;
      deliveryAddress: string;
      city: string;
      deliveryInstructions: string;
      paymentMethod: string;
      paymentReference?: string;
      promoCode?: string;
      items: { productId: string; quantity: number; selectedColor?: string }[];
    },
    idempotencyKey?: string
  ) =>
    apiRequest<{ order: Order; deduplicated?: boolean }>('/api/orders', {
      method: 'POST',
      headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
      body: JSON.stringify(payload),
    }),
  myOrders: () => apiRequest<{ orders: Order[] }>('/api/orders/my'),
  track: (orderNumber: string) =>
    apiRequest<{ order: Order }>(
      `/api/orders/track/${encodeURIComponent(orderNumber)}`
    ),
  listAll: () => apiRequest<{ orders: Order[] }>('/api/orders'),
  updateStatus: (
    id: string,
    payload: { orderStatus?: OrderStatus; paymentStatus?: PaymentStatus }
  ) =>
    apiRequest<{ order: Order }>(`/api/orders/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
};

export const adminApi = {
  analytics: () => apiRequest<{ analytics: AdminAnalytics }>('/api/admin/analytics'),
  customers: () =>
    apiRequest<{
      customers: Array<{
        id: string;
        name: string;
        email: string;
        phone: string;
        isActive: boolean;
        createdAt: string;
        orderCount: number;
        totalSpent: number;
        orders: Order[];
      }>;
    }>('/api/admin/customers'),
  toggleCustomerStatus: (id: string, isActive: boolean) =>
    apiRequest<{ success: boolean }>(
      `/api/admin/customers/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ isActive }) }
    ),
  promotions: () => apiRequest<{ promotions: Promotion[] }>('/api/admin/promotions'),
  updatePromotion: (id: string, payload: Partial<Promotion>) =>
    apiRequest<{ promotion: Promotion }>(
      `/api/admin/promotions/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) }
    ),
  createPromotion: (payload: Partial<Promotion>) =>
    apiRequest<{ promotion: Promotion }>('/api/admin/promotions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  subscribers: () =>
    apiRequest<{ subscribers: NewsletterSubscriber[] }>('/api/admin/subscribers'),
  removeSubscriber: (id: string) =>
    apiRequest<{ success: boolean }>(
      `/api/admin/subscribers/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  messages: () => apiRequest<{ messages: ContactMessage[] }>('/api/admin/messages'),
  updateMessageStatus: (id: string, status: 'new' | 'resolved') =>
    apiRequest<{ success: boolean; status: 'new' | 'resolved' }>(
      `/api/admin/messages/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) }
    ),
  deleteMessage: (id: string) =>
    apiRequest<{ success: boolean }>(
      `/api/admin/messages/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  reviews: () => apiRequest<{ reviews: Review[] }>('/api/admin/reviews'),
  deleteReview: (id: string) =>
    apiRequest<{ success: boolean }>(
      `/api/admin/reviews/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    ),
  clearDemoData: () =>
    apiRequest<{
      success: boolean;
      removed: { orders: number; reviews: number; subscribers: number };
    }>('/api/admin/clear-demo-data', { method: 'POST' }),
  updateSettings: (payload: Partial<StoreSettings>) =>
    apiRequest<{ settings: StoreSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  extractProductFromScreenshots: (formData: FormData) =>
    apiRequest<{ draft: ExtractedProductDraft }>(
      '/api/admin/products/extract-from-screenshots',
      {
        method: 'POST',
        body: formData,
      }
    ),
  extractProductFromUrl: (payload: {
    url: string;
    features?: string;
    categoryId?: string;
    price?: number;
    stock?: number;
  }) =>
    apiRequest<{ draft: ExtractedProductDraft }>(
      '/api/admin/products/extract-from-url',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};
