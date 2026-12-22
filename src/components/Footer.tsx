import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { sanitizeHref } from '../utils/commerce';

export const Footer: React.FC = () => {
  const { settings, categories, navigate } = useStore();

  const handleLink = (e: React.MouseEvent, path: string) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <footer className="bg-[#070C1A] text-slate-300 border-t border-white/10 print:hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        {/* Brand Column */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5">
            <svg width="26" height="26" viewBox="0 0 64 64" aria-hidden="true">
              <rect width="64" height="64" rx="10" fill="#162244" />
              <path
                d="M18 20h28L22 44h24"
                stroke="#D9B64E"
                strokeWidth="5"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </svg>
            <span className="font-display text-xl font-bold text-white">
              {settings?.storeName || 'Planet Z Mart'}
            </span>
          </div>
          <p className="text-sm text-slate-400 leading-relaxed">
            {settings?.tagline || 'Premium Picks. Elevated Living.'} Curated gadgets,
            imported watches, and structured backpacks designed for everyday refinement.
          </p>
          <div className="flex items-center gap-4 pt-1 text-xs font-medium">
            <a
              href={sanitizeHref(settings?.socialLinks?.facebook, 'https://facebook.com')}
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 hover:text-[#D9B64E] transition-colors"
            >
              Facebook
            </a>
            <span className="text-slate-600">·</span>
            <a
              href={sanitizeHref(settings?.socialLinks?.instagram, 'https://instagram.com')}
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 hover:text-[#D9B64E] transition-colors"
            >
              Instagram
            </a>
            <span className="text-slate-600">·</span>
            <a
              href={sanitizeHref(settings?.socialLinks?.youtube, 'https://youtube.com')}
              target="_blank"
              rel="noreferrer"
              className="text-slate-400 hover:text-[#D9B64E] transition-colors"
            >
              YouTube
            </a>
          </div>
        </div>

        {/* Quick Links */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
            Quick Links
          </h3>
          <ul className="space-y-2.5 text-sm">
            <li>
              <a href="/" onClick={(e) => handleLink(e, '/')} className="hover:text-white transition-colors">
                Home
              </a>
            </li>
            <li>
              <a href="/shop" onClick={(e) => handleLink(e, '/shop')} className="hover:text-white transition-colors">
                All Products
              </a>
            </li>
            <li>
              <a href="/track-order" onClick={(e) => handleLink(e, '/track-order')} className="hover:text-white transition-colors">
                Track Your Order
              </a>
            </li>
            <li>
              <a href="/about" onClick={(e) => handleLink(e, '/about')} className="hover:text-white transition-colors">
                About Planet Z Mart
              </a>
            </li>
            <li>
              <a href="/contact" onClick={(e) => handleLink(e, '/contact')} className="hover:text-white transition-colors">
                Contact Support
              </a>
            </li>
          </ul>
        </div>

        {/* Categories */}
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
            Product Categories
          </h3>
          <ul className="space-y-2.5 text-sm">
            {categories.map((cat) => (
              <li key={cat.id}>
                <a
                  href={`/shop?category=${cat.slug}`}
                  onClick={(e) => handleLink(e, `/shop?category=${cat.slug}`)}
                  className="hover:text-white transition-colors"
                >
                  {cat.name}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Customer Support & Contact */}
        <div className="space-y-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
            Customer Support
          </h3>
          <ul className="space-y-2.5 text-sm text-slate-400">
            <li className="flex items-start gap-2">
              <Phone className="w-4 h-4 text-[#D9B64E] mt-0.5 shrink-0" />
              <span>{settings?.contactPhone || '+880 1700-123456'}</span>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="w-4 h-4 text-[#D9B64E] mt-0.5 shrink-0" />
              <span>{settings?.contactEmail || 'support@planetzmart.com'}</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#D9B64E] mt-0.5 shrink-0" />
              <span>{settings?.contactAddress || 'Banani Road 11, Dhaka 1213'}</span>
            </li>
          </ul>
          <div className="pt-2 space-y-1.5 text-xs">
            <a
              href="/policies/privacy"
              onClick={(e) => handleLink(e, '/policies/privacy')}
              className="block text-slate-400 hover:text-white"
            >
              Privacy Policy
            </a>
            <a
              href="/policies/terms"
              onClick={(e) => handleLink(e, '/policies/terms')}
              className="block text-slate-400 hover:text-white"
            >
              Terms and Conditions
            </a>
            <a
              href="/policies/returns"
              onClick={(e) => handleLink(e, '/policies/returns')}
              className="block text-slate-400 hover:text-white"
            >
              Return and Refund Policy
            </a>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-400">
          <p>
            © {new Date().getFullYear()} {settings?.storeName || 'Planet Z Mart'}. All rights reserved.
          </p>
          <p>Premium Gadgets · Imported Watches · Laptop &amp; HardShell Backpacks</p>
        </div>
      </div>
    </footer>
  );
};
