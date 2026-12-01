import type {
  Address,
  Category,
  ContactMessage,
  NewsletterSubscriber,
  Order,
  Product,
  Promotion,
  Review,
  StoreSettings,
  UserRole,
} from '../../src/types/store';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  wishlistProductIds: string[];
  createdAt: string;
}

export interface DatabaseSchema {
  users: UserRecord[];
  addresses: Address[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  promotions: Promotion[];
  newsletterSubscribers: NewsletterSubscriber[];
  reviews: Review[];
  contactMessages: ContactMessage[];
  storeSettings: StoreSettings;
}
