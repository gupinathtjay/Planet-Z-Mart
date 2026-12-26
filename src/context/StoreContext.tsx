import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  authApi,
  getStoredToken,
  productsApi,
  setStoredToken,
  storeApi,
} from '../services/api';
import type {
  Address,
  CartItem,
  Category,
  Product,
  Promotion,
  Review,
  StoreSettings,
  User,
} from '../types/store';

const CART_STORAGE_KEY = 'pzm_cart_items';
const WISHLIST_STORAGE_KEY = 'pzm_guest_wishlist';

interface StoreContextValue {
  currentPath: string;
  navigate: (path: string) => void;
  loading: boolean;
  settings: StoreSettings | null;
  categories: Category[];
  promotions: Promotion[];
  testimonials: Review[];
  products: Product[];
  user: User | null;
  addresses: Address[];
  cart: CartItem[];
  wishlistIds: string[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  clearToast: () => void;
  addToCart: (product: Product, quantity?: number, selectedColor?: string) => void;
  updateCartQuantity: (productId: string, selectedColor: string | undefined, qty: number) => void;
  removeFromCart: (productId: string, selectedColor?: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => Promise<void>;
  loginUser: (token: string, user: User) => Promise<void>;
  logoutUser: () => void;
  refreshAccount: () => Promise<void>;
  refreshStoreData: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

function loadLocalCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadGuestWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentPath, setCurrentPath] = useState<string>(
    () => `${window.location.pathname}${window.location.search}`
  );
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [testimonials, setTestimonials] = useState<Review[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [cart, setCart] = useState<CartItem[]>(loadLocalCart);
  const [guestWishlist, setGuestWishlist] = useState<string[]>(loadGuestWishlist);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const toastTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToastMessage(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = setTimeout(() => {
      toastTimerRef.current = null;
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const navigate = useCallback((path: string) => {
    const next = path.startsWith('/') ? path : `/${path}`;
    if (next !== `${window.location.pathname}${window.location.search}`) {
      window.history.pushState({}, '', next);
    }
    setCurrentPath(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(`${window.location.pathname}${window.location.search}`);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(guestWishlist));
    } catch {
      // Ignore storage errors
    }
  }, [guestWishlist]);

  const lastRefreshRef = React.useRef<number>(0);

  const refreshStoreData = useCallback(async () => {
    lastRefreshRef.current = Date.now();
    const [boot, catalog] = await Promise.all([
      storeApi.bootstrap(),
      productsApi.list(),
    ]);
    setSettings(boot.settings);
    setCategories(boot.categories);
    setPromotions(boot.promotions);
    setTestimonials(boot.testimonials);
    setProducts(catalog.products);
    if (boot.settings?.storeName) {
      document.title = `${boot.settings.storeName} — ${boot.settings.tagline}`;
    }
  }, []);

  const refreshAccount = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setAddresses([]);
      return;
    }
    try {
      const data = await authApi.me();
      setUser(data.user);
      setAddresses(data.addresses);
    } catch {
      setStoredToken(null);
      setUser(null);
      setAddresses([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await Promise.all([refreshStoreData(), refreshAccount()]);
      } catch (err) {
        console.error('Failed to load Planet Z Mart store:', err);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshStoreData, refreshAccount]);

  useEffect(() => {
    const onFocus = () => {
      if (Date.now() - lastRefreshRef.current > 2000) {
        refreshStoreData().catch(() => {});
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshStoreData]);

  useEffect(() => {
    const pathname = currentPath.split('?')[0];
    if ((pathname === '/' || pathname === '/shop') && Date.now() - lastRefreshRef.current > 1500) {
      refreshStoreData().catch(() => {});
    }

    const storeTitle = settings?.storeName || 'Planet Z Mart';
    const tagline = settings?.tagline || 'Premium Picks. Elevated Living.';
    let pageTitle = `${storeTitle} — ${tagline}`;
    if (pathname === '/shop') pageTitle = `Shop Collection | ${storeTitle}`;
    else if (pathname.startsWith('/product/')) pageTitle = `Product Details | ${storeTitle}`;
    else if (pathname === '/checkout') pageTitle = `Checkout | ${storeTitle}`;
    else if (pathname === '/track-order') pageTitle = `Track Order | ${storeTitle}`;
    else if (pathname === '/about') pageTitle = `About Us | ${storeTitle}`;
    else if (pathname === '/contact') pageTitle = `Contact Support | ${storeTitle}`;
    else if (pathname === '/policies/privacy') pageTitle = `Privacy Policy | ${storeTitle}`;
    else if (pathname === '/policies/terms') pageTitle = `Terms & Conditions | ${storeTitle}`;
    else if (pathname === '/policies/returns') pageTitle = `Return & Refund Policy | ${storeTitle}`;
    else if (pathname === '/admin') pageTitle = `Admin Console | ${storeTitle}`;
    else if (pathname === '/account') pageTitle = `My Account | ${storeTitle}`;
    else if (pathname === '/login' || pathname === '/register') pageTitle = `Sign In | ${storeTitle}`;

    document.title = pageTitle;
  }, [currentPath, refreshStoreData, settings?.storeName, settings?.tagline]);

  const addToCart = useCallback(
    (product: Product, quantity = 1, selectedColor?: string) => {
      if (!product.isAvailable || product.stock <= 0) {
        showToast(`${product.name} is currently out of stock.`);
        return;
      }
      const chosenColor = selectedColor || product.colors[0] || undefined;

      setCart((prev) => {
        const totalCurrentForProduct = prev
          .filter((i) => i.productId === product.id)
          .reduce((sum, i) => sum + i.quantity, 0);

        const availableToAdd = Math.max(0, product.stock - totalCurrentForProduct);
        if (availableToAdd <= 0) {
          showToast(`Maximum available stock (${product.stock}) reached for ${product.name}.`);
          return prev;
        }
        const addQty = Math.min(quantity, availableToAdd);
        const existingIndex = prev.findIndex(
          (i) => i.productId === product.id && i.selectedColor === chosenColor
        );

        if (existingIndex >= 0) {
          const next = [...prev];
          next[existingIndex] = {
            ...next[existingIndex],
            quantity: next[existingIndex].quantity + addQty,
            price: product.price,
            stock: product.stock,
          };
          return next;
        }

        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            slug: product.slug,
            price: product.price,
            originalPrice: product.originalPrice,
            image: product.images[0] || '',
            categoryName: product.categoryName,
            quantity: addQty,
            stock: product.stock,
            selectedColor: chosenColor,
          },
        ];
      });

      setIsCartOpen(true);
      showToast(`Added ${product.name} to your cart.`);
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(
    (productId: string, selectedColor: string | undefined, qty: number) => {
      const liveProduct = products.find((p) => p.id === productId);
      setCart((prev) => {
        if (qty <= 0) {
          return prev.filter(
            (i) => !(i.productId === productId && i.selectedColor === selectedColor)
          );
        }
        const maxStock = liveProduct?.stock ?? 99;
        const otherVariantsQty = prev
          .filter((i) => i.productId === productId && i.selectedColor !== selectedColor)
          .reduce((sum, i) => sum + i.quantity, 0);
        const clamped = Math.min(qty, Math.max(1, maxStock - otherVariantsQty));
        return prev.map((i) =>
          i.productId === productId && i.selectedColor === selectedColor
            ? { ...i, quantity: clamped, stock: maxStock }
            : i
        );
      });
    },
    [products]
  );

  const removeFromCart = useCallback((productId: string, selectedColor?: string) => {
    setCart((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && i.selectedColor === selectedColor)
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const wishlistIds = user ? user.wishlistProductIds : guestWishlist;

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (user) {
        const res = await authApi.toggleWishlist(productId);
        setUser((prev) =>
          prev ? { ...prev, wishlistProductIds: res.wishlistProductIds } : prev
        );
        const added = res.wishlistProductIds.includes(productId);
        showToast(added ? 'Saved to your wishlist.' : 'Removed from your wishlist.');
      } else {
        setGuestWishlist((prev) => {
          const exists = prev.includes(productId);
          const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
          showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
          return next;
        });
      }
    },
    [user, showToast]
  );

  const loginUser = useCallback(
    async (token: string, nextUser: User) => {
      setStoredToken(token);
      setUser(nextUser);
      if (guestWishlist.length > 0) {
        const toSync = guestWishlist.filter(
          (id) => !nextUser.wishlistProductIds.includes(id)
        );
        for (const productId of toSync) {
          try {
            await authApi.toggleWishlist(productId);
          } catch {
            // Ignore missing/invalid products during sync
          }
        }
        setGuestWishlist([]);
      }
      await refreshAccount();
    },
    [guestWishlist, refreshAccount]
  );

  const logoutUser = useCallback(() => {
    setStoredToken(null);
    setUser(null);
    setAddresses([]);
    showToast('Signed out of your account.');
    if (window.location.pathname.startsWith('/admin') || window.location.pathname.startsWith('/account')) {
      navigate('/');
    }
  }, [navigate, showToast]);

  return (
    <StoreContext.Provider
      value={{
        currentPath,
        navigate,
        loading,
        settings,
        categories,
        promotions,
        testimonials,
        products,
        user,
        addresses,
        cart,
        wishlistIds,
        isCartOpen,
        setIsCartOpen,
        isSearchOpen,
        setIsSearchOpen,
        quickViewProduct,
        setQuickViewProduct,
        toastMessage,
        showToast,
        clearToast,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        toggleWishlist,
        loginUser,
        logoutUser,
        refreshAccount,
        refreshStoreData,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
