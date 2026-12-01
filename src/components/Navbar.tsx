import React, { useEffect, useState } from 'react';
import {
  Heart,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const Navbar: React.FC = () => {
  const {
    currentPath,
    navigate,
    settings,
    cart,
    wishlistIds,
    user,
    setIsCartOpen,
    setIsSearchOpen,
  } = useStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [announcementIndex, setAnnouncementIndex] = useState(0);
  const [showAnnouncement, setShowAnnouncement] = useState(true);

  const messages = settings?.announcementMessages?.length
    ? settings.announcementMessages
    : ['Welcome to Planet Z Mart — Premium Picks. Elevated Living.'];

  useEffect(() => {
    if (messages.length <= 1) return;
    const timer = setInterval(() => {
      setAnnouncementIndex((prev) => (prev + 1) % messages.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [messages.length]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'Shop', path: '/shop' },
    { label: 'Gadgets', path: '/shop?category=gadgets' },
    { label: 'Watches', path: '/shop?category=imported-watches' },
    { label: 'Backpacks', path: '/shop?category=backpacks' },
    { label: 'About Us', path: '/about' },
    { label: 'Contact', path: '/contact' },
  ];

  const handleNav = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="sticky top-0 z-40 print:hidden">
      {showAnnouncement && (
        <div className="bg-[#070C1A] text-slate-200 border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-8 flex items-center justify-between text-xs">
            <span className="hidden sm:inline text-[#D9B64E] font-medium tracking-wide whitespace-nowrap">
              {settings?.tagline || 'Premium Picks. Elevated Living.'}
            </span>
            <p className="truncate text-center flex-1 px-2 text-slate-200 font-normal">
              {messages[announcementIndex % messages.length]}
            </p>
            <button
              type="button"
              onClick={() => setShowAnnouncement(false)}
              aria-label="Dismiss announcement"
              className="text-slate-400 hover:text-white transition-colors p-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <header className="bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden p-1.5 -ml-1 text-[#0B132B] hover:bg-slate-100 rounded-md min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/');
              }}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B] rounded"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 64 64"
                aria-hidden="true"
                className="shrink-0 sm:w-7 sm:h-7"
              >
                <rect width="64" height="64" rx="10" fill="#0B132B" />
                <path
                  d="M18 20h28L22 44h24"
                  stroke="#C59B27"
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
              <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#0B132B]">
                {settings?.logoText || 'Planet Z Mart'}
              </span>
            </a>
          </div>

          {/* Zone 2: Single-line Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            {navItems.map((item) => {
              const isActive =
                item.path === '/'
                  ? currentPath === '/'
                  : currentPath === item.path ||
                    (item.path === '/shop' && currentPath === '/shop');
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav(item.path);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                    isActive
                      ? 'text-[#0B132B] border-[#B8860B] font-semibold'
                      : 'border-transparent hover:text-[#0B132B] hover:border-slate-300'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Interactive Store Controls & Primary Cart Action */}
          <div className="flex items-center gap-1 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsSearchOpen(true)}
              aria-label="Search products"
              className="p-1.5 sm:p-2 text-slate-700 hover:text-[#0B132B] hover:bg-slate-100 rounded-md transition-colors min-h-[40px] min-w-[36px] sm:min-w-[40px] flex items-center justify-center"
            >
              <Search className="w-4 h-4" />
            </button>

            <a
              href="/account?tab=wishlist"
              onClick={(e) => {
                e.preventDefault();
                handleNav('/account?tab=wishlist');
              }}
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              className="relative p-1.5 sm:p-2 text-slate-700 hover:text-[#0B132B] hover:bg-slate-100 rounded-md transition-colors min-h-[40px] min-w-[36px] sm:min-w-[40px] flex items-center justify-center"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 text-[10px] font-mono font-semibold text-[#9A6F08] leading-none">
                  {wishlistIds.length}
                </span>
              )}
            </a>

            {user?.role === 'admin' && (
              <a
                href="/admin"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/admin');
                }}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#0B132B] bg-amber-50 border border-[#C59B27]/40 rounded-md hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#9A6F08]" />
                <span>Admin</span>
              </a>
            )}

            <a
              href={user ? '/account' : '/login'}
              onClick={(e) => {
                e.preventDefault();
                handleNav(user ? '/account' : '/login');
              }}
              aria-label={user ? `Account (${user.name})` : 'Login or Register'}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 hover:text-[#0B132B] hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-4 h-4" />
              <span>{user ? user.name.split(' ')[0] : 'Account'}</span>
            </a>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 text-xs font-semibold text-white bg-[#0B132B] hover:bg-[#162244] rounded-md transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <ShoppingBag className="w-4 h-4 text-[#D9B64E]" />
              <span className="hidden xs:inline sm:inline">Cart</span>
              <span className="font-mono tabular-nums text-[#D9B64E]">({cartCount})</span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-1">
            {navItems.map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className="block px-3 py-2.5 text-sm font-medium text-[#0B132B] hover:bg-slate-50 rounded-md"
              >
                {item.label}
              </a>
            ))}
            <div className="pt-3 mt-2 border-t border-slate-100 flex flex-wrap gap-2">
              <a
                href={user ? '/account' : '/login'}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(user ? '/account' : '/login');
                }}
                className="flex-1 text-center px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-md text-[#0B132B]"
              >
                {user ? 'My Account' : 'Sign In / Register'}
              </a>
              <a
                href="/track-order"
                onClick={(e) => {
                  e.preventDefault();
                  handleNav('/track-order');
                }}
                className="flex-1 text-center px-3 py-2.5 text-sm font-medium border border-slate-200 rounded-md text-[#0B132B]"
              >
                Track Order
              </a>
              {user?.role === 'admin' && (
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    handleNav('/admin');
                  }}
                  className="w-full text-center px-3 py-2.5 text-sm font-semibold bg-[#0B132B] text-white rounded-md"
                >
                  Open Admin Dashboard
                </a>
              )}
            </div>
          </div>
        )}
      </header>
    </div>
  );
};
