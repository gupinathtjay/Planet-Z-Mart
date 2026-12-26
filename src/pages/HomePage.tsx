import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Headphones,
  PackageCheck,
  Shield,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { ProductCarousel } from '../components/ProductCarousel';
import { storeApi } from '../services/api';
import { sanitizeHref } from '../utils/commerce';

export const HomePage: React.FC = () => {
  const { products, categories, promotions, testimonials, user, navigate } = useStore();
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [newsletterStatus, setNewsletterStatus] = useState<{
    type: 'idle' | 'loading' | 'success' | 'error';
    message?: string;
  }>({ type: 'idle' });

  const featuredProducts = [...products]
    .filter((p) => p.isFeatured && p.isAvailable)
    .sort((a, b) => a.featuredOrder - b.featuredOrder)
    .slice(0, 8);

  const bestSellers = [...products]
    .filter((p) => p.isAvailable && (p.isBestSeller || p.salesCount > 0))
    .sort((a, b) => b.salesCount - a.salesCount)
    .slice(0, 4);

  const isDuplicateSingleBestSeller =
    bestSellers.length === 1 &&
    featuredProducts.length === 1 &&
    bestSellers[0].id === featuredProducts[0].id;

  const activePromo = promotions[0];
  const visibleTestimonials = testimonials.filter(
    (t) => !t.isDemo || import.meta.env.DEV
  );

  const handleNewsletterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.trim()) return;
    setNewsletterStatus({ type: 'loading' });
    try {
      const res = await storeApi.subscribeNewsletter(newsletterEmail.trim());
      setNewsletterStatus({ type: 'success', message: res.message });
      setNewsletterEmail('');
    } catch (err) {
      setNewsletterStatus({ type: 'error', message: (err as Error).message });
    }
  };

  const benefits = [
    {
      icon: Sparkles,
      title: 'Carefully Selected Products',
      description:
        'Every timepiece, gadget, and backpack is curated for refined form and daily durability.',
    },
    {
      icon: PackageCheck,
      title: 'Quality-Focused Shopping',
      description:
        'Transparent material specifications and inspected packaging before dispatch.',
    },
    {
      icon: Shield,
      title: 'Secure Checkout',
      description:
        'Authoritative server-verified order pricing with Cash on Delivery and manual verification options.',
    },
    {
      icon: Headphones,
      title: 'Customer Support',
      description:
        'Responsive local support for product inquiries, order tracking, and pre-order assistance.',
    },
    {
      icon: Truck,
      title: 'Convenient Shopping Experience',
      description:
        'Fast catalog filtering, saved wishlists, and real-time order status updates.',
    },
  ];

  return (
    <div className="bg-[#F8F9FA]">
      {/* C. Hero Section */}
      <section className="bg-[#0B132B] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center space-y-6">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#D9B64E]">
              Planet Z Mart · Curated Essentials
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-white">
              Discover a World of Premium.
            </h1>
            <p className="text-base text-slate-300 leading-relaxed max-w-lg">
              Explore carefully selected gadgets, imported watches, and premium everyday
              essentials designed to elevate your lifestyle.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-6 py-3 bg-[#C59B27] hover:bg-[#D9B64E] text-[#070C1A] text-sm font-bold rounded-md inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#featured-products"
                className="px-6 py-3 border border-white/25 hover:border-white/50 text-white text-sm font-semibold rounded-md transition-colors whitespace-nowrap"
              >
                Shop Featured Products
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="relative h-full min-h-[280px] sm:min-h-[380px] rounded-lg overflow-hidden border border-white/10 bg-[#162244]">
              <img
                src="/src/assets/images/hero_planet_z_1794926560957.jpg"
                alt="Planet Z Mart curated chronograph watch, ANC earbuds, and commuter laptop backpack"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070C1A]/60 via-transparent to-transparent pointer-events-none" />
            </div>
          </div>
        </div>
      </section>

      {/* D. Featured Products — High Priority */}
      <section id="featured-products" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10 border-b border-slate-200 pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1.5">
              Curated Selection
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-[#0B132B]">
              Featured Products
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Handpicked essentials worth discovering.
            </p>
          </div>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B132B] hover:text-[#9A6F08] whitespace-nowrap shrink-0"
          >
            <span>View All Products</span>
            <ArrowRight className="w-4 h-4" />
          </a>
        </div>

        {featuredProducts.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center space-y-3">
            <p className="text-sm text-slate-600">
              {user?.role === 'admin'
                ? 'No featured products are currently selected. Mark products as Featured & Available in the Admin Dashboard.'
                : 'New featured arrivals are being curated. Explore our departments below or visit the full catalog.'}
            </p>
            {user?.role === 'admin' ? (
              <button
                type="button"
                onClick={() => navigate('/admin')}
                className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Open Admin Dashboard
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Browse Departments
              </button>
            )}
          </div>
        ) : (
          <ProductCarousel
            products={featuredProducts}
            ariaLabel="Featured Products"
            desktopColumns={4}
          />
        )}
      </section>

      {/* E. Shop by Category */}
      <section className="bg-white border-y border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1.5">
              Departments
            </p>
            <h2 className="font-display text-3xl font-bold text-[#0B132B]">
              Shop by Category
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {categories.map((cat) => (
              <div
                key={cat.id}
                className="group border border-slate-200 rounded-lg overflow-hidden bg-[#F8F9FA] flex flex-col justify-between transition-all hover:shadow-md"
              >
                <div>
                  <div className="aspect-[4/3] overflow-hidden bg-slate-200">
                    <img
                      src={cat.imageUrl}
                      alt={cat.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-5">
                    <h3 className="text-base font-bold text-[#0B132B] mb-1.5">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {cat.description}
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-5">
                  <button
                    type="button"
                    onClick={() => navigate(`/shop?category=${cat.slug}`)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B132B] hover:text-[#9A6F08] transition-colors"
                  >
                    <span>Explore Category</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* F. Best Sellers Section */}
      {bestSellers.length > 0 && !isDuplicateSingleBestSeller && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1.5">
                Customer Favorites
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B132B]">
                Our Best Sellers
              </h2>
              <p className="text-sm text-slate-600 mt-1">
                Ranked by verified store order volume.
              </p>
            </div>
            <a
              href="/shop?sort=popularity"
              onClick={(e) => {
                e.preventDefault();
                navigate('/shop?sort=popularity');
              }}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B132B] hover:text-[#9A6F08]"
            >
              <span>Browse Best Sellers</span>
              <ArrowRight className="w-4 h-4" />
            </a>
          </div>

          <ProductCarousel
            products={bestSellers}
            ariaLabel="Our Best Sellers"
            desktopColumns={4}
          />
        </section>
      )}

      {/* G. Promotional Banner */}
      {activePromo && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16">
          <div className="bg-[#0B132B] rounded-xl overflow-hidden border border-slate-800 grid grid-cols-1 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-6 p-8 sm:p-12 flex flex-col justify-center space-y-5">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#D9B64E]">
                {activePromo.discountCode
                  ? `Seasonal Code: ${activePromo.discountCode} (${activePromo.discountPercent}% Off)`
                  : 'Featured Campaign'}
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight">
                {activePromo.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-md">
                {activePromo.subtitle}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => navigate(sanitizeHref(activePromo.ctaLink, '/shop'))}
                  className="px-6 py-3 bg-[#C59B27] hover:bg-[#D9B64E] text-[#070C1A] text-sm font-bold rounded-md inline-flex items-center gap-2 transition-colors"
                >
                  <span>{activePromo.ctaLabel || 'Shop Now'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="lg:col-span-6 min-h-[260px]">
              <img
                src={activePromo.imageUrl}
                alt={activePromo.title}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>
      )}

      {/* H. Why Choose Planet Z Mart? */}
      <section className="bg-white border-t border-slate-200 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1.5">
              Store Standards
            </p>
            <h2 className="font-display text-3xl font-bold text-[#0B132B]">
              Why Choose Planet Z Mart?
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {benefits.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="p-5 bg-[#F8F9FA] border border-slate-200 rounded-lg space-y-3"
                >
                  <Icon className="w-5 h-5 text-[#9A6F08]" />
                  <h3 className="text-sm font-bold text-[#0B132B]">{b.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {b.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* I. Customer Testimonials */}
      {visibleTestimonials.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 mb-8">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08] mb-1">
                {visibleTestimonials.some((t) => t.isDemo)
                  ? 'Sample Demonstration Feedback'
                  : 'Verified Customer Perspectives'}
              </p>
              <h2 className="font-display text-3xl font-bold text-[#0B132B]">
                Customer Perspectives
              </h2>
            </div>
            {visibleTestimonials.some((t) => t.isDemo) && (
              <p className="text-xs text-slate-500">
                Demonstration samples shown in local development only.
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {visibleTestimonials.map((item) => (
              <blockquote
                key={item.id}
                className="bg-white border border-slate-200 rounded-lg p-6 flex flex-col justify-between gap-4"
              >
                <p className="text-sm text-slate-700 leading-relaxed">
                  “{item.comment}”
                </p>
                <footer className="pt-3 border-t border-slate-100 text-xs">
                  <p className="font-semibold text-[#0B132B]">{item.authorName}</p>
                  <p className="text-slate-500">
                    {item.authorLocation}
                    {item.isDemo ? ' · Demonstration Sample' : ''}
                  </p>
                </footer>
              </blockquote>
            ))}
          </div>
        </section>
      )}

      {/* J. Newsletter Subscription */}
      <section className="bg-[#0B132B] text-white py-14 border-t border-white/10">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D9B64E]">
            Planet Z Mart Dispatch
          </p>
          <h2 className="font-display text-3xl font-bold">
            Stay Ahead of the Trends.
          </h2>
          <p className="text-sm text-slate-300 max-w-lg mx-auto">
            Receive updates on new timepiece arrivals, compact desk gadgets, and
            limited-batch carry collections.
          </p>

          <form
            onSubmit={handleNewsletterSubmit}
            className="mt-4 flex flex-col sm:flex-row gap-3 max-w-md mx-auto"
          >
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="Enter your email address"
              aria-label="Email address for newsletter"
              className="flex-1 px-4 py-3 rounded-md bg-white text-[#0B132B] placeholder:text-slate-400 text-sm focus:outline-none focus:ring-2 focus:ring-[#D9B64E]"
            />
            <button
              type="submit"
              disabled={newsletterStatus.type === 'loading'}
              className="px-6 py-3 bg-[#C59B27] hover:bg-[#D9B64E] text-[#070C1A] text-sm font-bold rounded-md transition-colors whitespace-nowrap"
            >
              {newsletterStatus.type === 'loading' ? 'Subscribing...' : 'Subscribe'}
            </button>
          </form>

          {newsletterStatus.message && (
            <p
              className={`text-xs inline-flex items-center gap-1.5 pt-1 ${
                newsletterStatus.type === 'success' ? 'text-[#D9B64E]' : 'text-red-300'
              }`}
            >
              {newsletterStatus.type === 'success' && <CheckCircle2 className="w-4 h-4" />}
              <span>{newsletterStatus.message}</span>
            </p>
          )}
        </div>
      </section>
    </div>
  );
};
