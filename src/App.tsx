import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { SearchModal } from './components/SearchModal';
import { QuickViewModal } from './components/QuickViewModal';
import { HomePage } from './pages/HomePage';
import { CatalogPage } from './pages/CatalogPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage } from './pages/OrderConfirmationPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { AuthPage } from './pages/AuthPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AboutPage, ContactPage, PolicyPage } from './pages/InfoPages';

const NotFoundPage: React.FC = () => {
  const { navigate } = useStore();
  return (
    <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
        404 · Page Not Found
      </p>
      <h1 className="font-display text-4xl font-bold text-[#0B132B]">
        We couldn&apos;t find that page
      </h1>
      <p className="text-sm text-slate-600">
        The link may be outdated or moved. Explore our curated collection or return to the homepage.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-5 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
        >
          Return Home
        </button>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-5 py-2.5 border border-slate-300 text-[#0B132B] text-xs font-semibold rounded-md"
        >
          Browse Catalog
        </button>
      </div>
    </div>
  );
};

const AppRouter: React.FC = () => {
  const { currentPath, loading, toastMessage } = useStore();
  const pathname = currentPath.split('?')[0];

  const renderPage = () => {
    if (pathname === '/' || pathname === '' || pathname === '/index.html') {
      return <HomePage />;
    }
    if (pathname === '/shop') {
      return <CatalogPage />;
    }
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.replace('/product/', ''));
      return <ProductDetailsPage slug={slug} />;
    }
    if (pathname === '/checkout') {
      return <CheckoutPage />;
    }
    if (pathname.startsWith('/order-confirmation/')) {
      const orderNumber = decodeURIComponent(
        pathname.replace('/order-confirmation/', '')
      );
      return <OrderConfirmationPage orderNumber={orderNumber} />;
    }
    if (pathname === '/track-order') {
      return <OrderTrackingPage />;
    }
    if (pathname === '/login') {
      return <AuthPage initialMode="login" />;
    }
    if (pathname === '/register') {
      return <AuthPage initialMode="register" />;
    }
    if (pathname === '/account') {
      return <AccountPage />;
    }
    if (pathname === '/admin') {
      return <AdminDashboardPage />;
    }
    if (pathname === '/about') {
      return <AboutPage />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }
    if (pathname === '/policies/privacy') {
      return <PolicyPage type="privacy" />;
    }
    if (pathname === '/policies/terms') {
      return <PolicyPage type="terms" />;
    }
    if (pathname === '/policies/returns') {
      return <PolicyPage type="returns" />;
    }
    return <NotFoundPage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0B132B]">
      <Navbar />

      <main className="flex-1">
        {loading ? (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-8 animate-pulse">
            <div className="h-64 bg-slate-200 rounded-lg" />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              <div className="h-56 bg-slate-200 rounded-lg" />
              <div className="h-56 bg-slate-200 rounded-lg" />
              <div className="h-56 bg-slate-200 rounded-lg" />
              <div className="h-56 bg-slate-200 rounded-lg" />
            </div>
          </div>
        ) : (
          renderPage()
        )}
      </main>

      <Footer />
      <CartDrawer />
      <SearchModal />
      <QuickViewModal />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="print:hidden fixed bottom-5 right-5 z-50 bg-[#0B132B] text-white px-4 py-3 rounded-md shadow-lg border border-white/15 text-xs font-medium max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
