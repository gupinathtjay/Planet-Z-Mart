import React, { useCallback, useEffect, useState } from 'react';
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';
import {
  AlertTriangle,
  BarChart3,
  Camera,
  CheckCircle2,
  Edit3,
  Link2,
  Mail,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ScreenshotImportModal,
  type ProductImporterMode,
} from '../components/ScreenshotImportModal';
import { useStore } from '../context/StoreContext';
import { adminApi, ordersApi, productsApi, storeApi } from '../services/api';
import {
  formatBDT,
  getOrderStatusLabel,
  SPECIFICATION_TEMPLATES,
} from '../utils/commerce';
import {
  buildEditableProductFromDraft,
  type ExtractedProductDraft,
  type ExtractedScreenshotAsset,
} from '../utils/productImport';
import type {
  AdminAnalytics,
  ContactMessage,
  NewsletterSubscriber,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductSellerInfo,
  ProductSpecification,
  Promotion,
  Review,
  StoreSettings,
} from '../types/store';

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'customers'
  | 'promotions'
  | 'settings';

export const AdminDashboardPage: React.FC = () => {
  const { user, categories, navigate, refreshStoreData, showToast } = useStore();

  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<
    Array<{
      id: string;
      name: string;
      email: string;
      phone: string;
      isActive: boolean;
      createdAt: string;
      orderCount: number;
      totalSpent: number;
      orders: Order[];
    }>
  >([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [subscribers, setSubscribers] = useState<NewsletterSubscriber[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [settingsForm, setSettingsForm] = useState<StoreSettings | null>(null);
  const [loading, setLoading] = useState(true);

  // Product Editor Modal State
  const [editingProduct, setEditingProduct] = useState<Partial<Product> | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [productFormError, setProductFormError] = useState<string | null>(null);
  const [colorsInput, setColorsInput] = useState('Midnight Black');
  const [extraImagesInput, setExtraImagesInput] = useState('');
  const [showcaseImagesInput, setShowcaseImagesInput] = useState('');
  const [showScreenshotImporter, setShowScreenshotImporter] = useState(false);
  const [importerMode, setImporterMode] = useState<ProductImporterMode>('screenshots');
  const [extractedAssets, setExtractedAssets] = useState<ExtractedScreenshotAsset[]>([]);
  const [extractionNote, setExtractionNote] = useState<string | null>(null);

  // Selected Order Detail Modal
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // New Category Inline
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryDesc, setNewCategoryDesc] = useState('');
  const [clearingDemo, setClearingDemo] = useState(false);

  const loadAllAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const [
        analyticsRes,
        productsRes,
        ordersRes,
        customersRes,
        promoRes,
        subRes,
        msgRes,
        revRes,
        bootRes,
      ] = await Promise.all([
        adminApi.analytics(),
        productsApi.list(),
        ordersApi.listAll(),
        adminApi.customers(),
        adminApi.promotions(),
        adminApi.subscribers(),
        adminApi.messages(),
        adminApi.reviews(),
        storeApi.bootstrap(),
      ]);
      setAnalytics(analyticsRes.analytics);
      setProducts(productsRes.products);
      setOrders(ordersRes.orders);
      setCustomers(customersRes.customers);
      setPromotions(promoRes.promotions);
      setSubscribers(subRes.subscribers);
      setMessages(msgRes.messages);
      setReviews(revRes.reviews);
      setSettingsForm(bootRes.settings);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (user?.role === 'admin') {
      loadAllAdminData();
    } else {
      setLoading(false);
    }
  }, [user, loadAllAdminData]);

  useEffect(() => {
    if (!editingProduct && !selectedOrder) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (editingProduct) setEditingProduct(null);
        else if (selectedOrder) setSelectedOrder(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingProduct, selectedOrder]);

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B132B]">
          Administrator Access Required
        </h1>
        <p className="text-sm text-slate-600">
          Please sign in with an administrator account to manage Planet Z Mart products,
          orders, and store configuration.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-3 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const openNewProductModal = () => {
    setIsNewProduct(true);
    setProductFormError(null);
    setColorsInput('Midnight Black');
    setExtraImagesInput('');
    setShowcaseImagesInput('');
    setExtractedAssets([]);
    setExtractionNote(null);
    setEditingProduct({
      name: '',
      sku: `PZM-${Date.now().toString().slice(-4)}`,
      categoryId: categories[0]?.id || '',
      shortDescription: '',
      description: '',
      price: undefined,
      originalPrice: null,
      stock: 10,
      isAvailable: true,
      isFeatured: false,
      featuredOrder: products.length + 1,
      isBestSeller: false,
      isDemoData: false,
      images: [categories[0]?.imageUrl || ''],
      showcaseImages: [],
      specifications: [{ id: 'spec-1', label: '', value: '' }],
      sellerInfo: null,
      colors: ['Midnight Black'],
      brand: '',
      model: '',
    });
  };

  const openImporter = (mode: ProductImporterMode) => {
    setImporterMode(mode);
    setShowScreenshotImporter(true);
  };

  const handleDraftFromImporter = async (
    draft: ExtractedProductDraft,
    options?: { saveImmediately?: boolean; sourceMode?: ProductImporterMode }
  ) => {
    const editable = buildEditableProductFromDraft(draft, products.length + 1);
    const hasPrice = typeof editable.price === 'number' && editable.price > 0;

    if (options?.saveImmediately && hasPrice && editable.categoryId) {
      await productsApi.create(editable);
      setShowScreenshotImporter(false);
      setActiveTab('products');
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast(
        `Added "${draft.name}" to your Product List. Click Edit anytime to adjust price or details.`
      );
      return;
    }

    setIsNewProduct(true);
    setProductFormError(
      options?.saveImmediately && !hasPrice
        ? 'Product info extracted from link — please enter a Selling Price (BDT ৳) below and click Create Product to add it to your product list.'
        : null
    );
    setColorsInput((editable.colors || ['Midnight Black']).join(', '));
    setExtraImagesInput((editable.images || []).slice(1).join('\n'));
    setShowcaseImagesInput((editable.showcaseImages || []).join('\n'));
    setExtractedAssets(draft.assets || []);
    setExtractionNote(
      draft.analysisNotes ||
        `Imported ${draft.specifications.length} specification(s) and ${draft.assets.length} asset(s).`
    );
    setEditingProduct(editable);
    setShowScreenshotImporter(false);
    setActiveTab('products');
    showToast(
      options?.sourceMode === 'url'
        ? 'Product details extracted from link. Review and save.'
        : 'Product draft extracted from screenshots. Review details and save.'
    );
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setProductFormError(null);

    const effectiveCategoryId = editingProduct.categoryId || categories[0]?.id || '';
    const parsedPrice = Number(editingProduct.price);
    const parsedStock = Number(editingProduct.stock ?? 0);

    if (!editingProduct.name || editingProduct.name.trim().length < 2) {
      setProductFormError('Please enter a product name (at least 2 characters).');
      return;
    }
    if (!effectiveCategoryId) {
      setProductFormError('Please select a product category.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setProductFormError('Please enter a valid price greater than 0.');
      return;
    }
    if (!Number.isInteger(parsedStock) || parsedStock < 0) {
      setProductFormError('Stock quantity must be a whole number (0 or higher).');
      return;
    }

    const parsedColors = colorsInput
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    const primaryImage = (editingProduct.images && editingProduct.images[0]) || '';
    const extraImages = extraImagesInput
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);
    const mergedImages = [primaryImage, ...extraImages].filter(Boolean);

    const parsedShowcase = showcaseImagesInput
      .split('\n')
      .map((u) => u.trim())
      .filter(Boolean);

    const payload: Partial<Product> = {
      ...editingProduct,
      categoryId: effectiveCategoryId,
      price: parsedPrice,
      stock: parsedStock,
      featuredOrder: Math.max(1, Number(editingProduct.featuredOrder) || 1),
      colors: parsedColors,
      images: mergedImages,
      showcaseImages: parsedShowcase,
    };

    setSavingProduct(true);
    try {
      if (isNewProduct) {
        await productsApi.create(payload);
        showToast('New product created.');
      } else if (editingProduct.id) {
        await productsApi.update(editingProduct.id, payload);
        showToast('Product updated.');
      }
      setEditingProduct(null);
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
    } catch (err) {
      const msg = (err as Error).message;
      setProductFormError(msg);
      showToast(msg);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleQuickProductUpdate = async (
    product: Product,
    patch: Partial<Product>
  ) => {
    try {
      await productsApi.update(product.id, patch);
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast(`Updated ${product.name}.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    try {
      await productsApi.remove(product.id);
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast(`Deleted ${product.name}.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;
    setUploadingImage(true);
    try {
      const res = await productsApi.uploadImage(file);
      setEditingProduct({
        ...editingProduct,
        images: [res.url, ...(editingProduct.images || []).filter(Boolean)],
      });
      showToast('Image uploaded securely.');
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setUploadingImage(false);
    }
  };

  const applySpecTemplate = (templateKey: 'watch' | 'bag' | 'gadget') => {
    if (!editingProduct) return;
    const existing = (editingProduct.specifications || []).filter(
      (s) => s.label.trim() || s.value.trim()
    );
    const existingLabels = new Set(existing.map((s) => s.label.trim().toLowerCase()));
    const additions: ProductSpecification[] = SPECIFICATION_TEMPLATES[templateKey]
      .filter((label) => !existingLabels.has(label.toLowerCase()))
      .map((label, idx) => ({
        id: `sp-${Date.now()}-${idx}`,
        label,
        value: '',
      }));
    setEditingProduct({
      ...editingProduct,
      specifications: [...existing, ...additions],
    });
  };

  const handleOrderStatusChange = async (
    orderId: string,
    orderStatus?: OrderStatus,
    paymentStatus?: PaymentStatus
  ) => {
    try {
      const res = await ordersApi.updateStatus(orderId, { orderStatus, paymentStatus });
      if (selectedOrder?.id === orderId) setSelectedOrder(res.order);
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast(`Order ${res.order.orderNumber} updated.`);
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settingsForm) return;
    try {
      await adminApi.updateSettings(settingsForm);
      await refreshStoreData();
      showToast('Store settings saved.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await productsApi.createCategory({
        name: newCategoryName.trim(),
        description: newCategoryDesc.trim(),
      });
      setNewCategoryName('');
      setNewCategoryDesc('');
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast('Category added.');
    } catch (err) {
      showToast((err as Error).message);
    }
  };

  const handleClearDemoData = async () => {
    setClearingDemo(true);
    try {
      const res = await adminApi.clearDemoData();
      await Promise.all([loadAllAdminData(), refreshStoreData()]);
      showToast(
        `Removed ${res.removed.orders} demo order(s), ${res.removed.reviews} demo review(s), and ${res.removed.subscribers} sample subscriber(s).`
      );
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setClearingDemo(false);
    }
  };

  const navTabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'products', label: 'Products & Featured', icon: Package },
    { id: 'orders', label: 'Orders', icon: ShoppingBag },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'promotions', label: 'Promotions & Interactions', icon: Sparkles },
    { id: 'settings', label: 'Store Settings & Policies', icon: Settings },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5 mb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#9A6F08]">
            Planet Z Mart Administration
          </p>
          <h1 className="font-display text-3xl font-bold text-[#0B132B]">
            Store Management Console
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={() => openImporter('url')}
            className="px-4 py-2.5 border border-[#0B132B] bg-white hover:bg-amber-50/50 text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-2 transition-colors"
          >
            <Link2 className="w-4 h-4 text-[#9A6F08]" />
            <span>Import from Link</span>
          </button>
          <button
            type="button"
            onClick={() => openImporter('screenshots')}
            className="px-4 py-2.5 border border-[#0B132B] bg-white hover:bg-amber-50/50 text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-2 transition-colors"
          >
            <Camera className="w-4 h-4 text-[#9A6F08]" />
            <span>Import from Screenshots</span>
          </button>
          <button
            type="button"
            onClick={openNewProductModal}
            className="px-4 py-2.5 bg-[#0B132B] hover:bg-[#162244] text-white text-xs font-semibold rounded-md inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4 text-[#D9B64E]" />
            <span>Add Product</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-lg p-2 space-y-1">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-md text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0B132B] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Main Content */}
        <div className="lg:col-span-9 space-y-6">
          {loading && !analytics ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
              Loading dashboard metrics...
            </div>
          ) : null}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && analytics && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Total Revenue', value: formatBDT(analytics.totalRevenue) },
                  { label: 'Total Orders', value: String(analytics.totalOrders) },
                  { label: 'Pending Orders', value: String(analytics.pendingOrders) },
                  { label: 'Total Customers', value: String(analytics.totalCustomers) },
                  { label: 'Total Products', value: String(analytics.totalProducts) },
                  {
                    label: 'Low Stock Items',
                    value: String(analytics.lowStockProducts.length),
                  },
                ].map((kpi) => (
                  <div
                    key={kpi.label}
                    className="bg-white border border-slate-200 rounded-lg p-4"
                  >
                    <p className="text-xs font-medium text-slate-500">{kpi.label}</p>
                    <p className="text-xl sm:text-2xl font-bold text-[#0B132B] mt-1 font-mono tabular-nums">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Publishing Readiness Checklist */}
              {(() => {
                const featuredActiveCount = products.filter(
                  (p) => p.isFeatured && p.isAvailable
                ).length;
                const demoOrdersCount = orders.filter((o) =>
                  o.id.startsWith('ord-demo-')
                ).length;
                const demoReviewsCount = reviews.filter(
                  (r) => r.isDemo || r.id.startsWith('rev-demo-')
                ).length;
                const demoSubsCount = subscribers.filter(
                  (s) => s.email === 'collector.demo@example.com'
                ).length;
                const totalDemoItems =
                  demoOrdersCount + demoReviewsCount + demoSubsCount;

                return (
                  <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-[#9A6F08]" />
                        <h2 className="text-sm font-bold text-[#0B132B]">
                          Publishing Readiness Checklist
                        </h2>
                      </div>
                      {totalDemoItems > 0 && (
                        <button
                          type="button"
                          disabled={clearingDemo}
                          onClick={handleClearDemoData}
                          className="px-3 py-1.5 border border-slate-300 hover:border-[#0B132B] bg-slate-50 hover:bg-white text-[#0B132B] text-xs font-semibold rounded-md transition-colors disabled:opacity-50 self-start sm:self-auto"
                        >
                          {clearingDemo
                            ? 'Clearing Sample Data...'
                            : `Clear Sample Demo Data (${totalDemoItems})`}
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-md border border-slate-200 bg-slate-50 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0B132B]">
                          {featuredActiveCount > 0 ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span>Featured Catalog</span>
                        </div>
                        <p className="text-slate-600">
                          {featuredActiveCount > 0
                            ? `${featuredActiveCount} featured product(s) live on homepage.`
                            : 'No active featured products yet. Add a product and mark Featured.'}
                        </p>
                      </div>

                      <div className="p-3 rounded-md border border-slate-200 bg-slate-50 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0B132B]">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>Legal &amp; Refund Policy</span>
                        </div>
                        <p className="text-slate-600">
                          Privacy &amp; Terms configured; Returns set to &ldquo;Coming soon.&rdquo;
                        </p>
                      </div>

                      <div className="p-3 rounded-md border border-slate-200 bg-slate-50 space-y-1">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0B132B]">
                          {totalDemoItems === 0 ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                          )}
                          <span>Pre-Launch Hygiene</span>
                        </div>
                        <p className="text-slate-600">
                          {totalDemoItems === 0
                            ? 'Sample data cleared. Update your admin password in Account Settings.'
                            : `${totalDemoItems} sample record(s) present. Clear before launch and rotate admin password in Account.`}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Chart.js Visualizations */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
                  <h2 className="text-sm font-bold text-[#0B132B] mb-4">
                    Monthly Revenue Trend (BDT)
                  </h2>
                  <div className="h-64">
                    <Bar
                      data={{
                        labels: analytics.monthlyRevenue.map((m) => m.month),
                        datasets: [
                          {
                            label: 'Revenue (৳)',
                            data: analytics.monthlyRevenue.map((m) => m.revenue),
                            backgroundColor: '#0B132B',
                            borderRadius: 4,
                          },
                        ],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                      }}
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
                  <h2 className="text-sm font-bold text-[#0B132B] mb-4">
                    Revenue by Category
                  </h2>
                  <div className="h-64 flex items-center justify-center">
                    <Doughnut
                      data={{
                        labels: analytics.categorySales.map((c) => c.category),
                        datasets: [
                          {
                            data: analytics.categorySales.map((c) => c.revenue),
                            backgroundColor: ['#0B132B', '#C59B27', '#334155', '#94A3B8'],
                            borderWidth: 1,
                          },
                        ],
                      }}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                          legend: {
                            position: 'bottom',
                            labels: { boxWidth: 10, font: { size: 11 } },
                          },
                        },
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Best Selling & Low Stock Tables */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <h2 className="text-sm font-bold text-[#0B132B] mb-3">
                    Best-Selling Products
                  </h2>
                  <div className="divide-y divide-slate-100 text-xs">
                    {analytics.bestSellingProducts.map((p) => (
                      <div key={p.id} className="py-2.5 flex justify-between items-center">
                        <span className="font-medium text-[#0B132B] truncate pr-3">
                          {p.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {p.salesCount} sold
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <h2 className="text-sm font-bold text-[#0B132B] mb-3">
                    Low Stock Alerts (≤ 5 units)
                  </h2>
                  {analytics.lowStockProducts.length === 0 ? (
                    <p className="text-xs text-slate-500">All products are well-stocked.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs">
                      {analytics.lowStockProducts.map((p) => (
                        <div key={p.id} className="py-2.5 flex justify-between items-center">
                          <span className="font-medium text-[#0B132B] truncate pr-3">
                            {p.name}
                          </span>
                          <span className="font-mono tabular-nums font-semibold text-amber-700 shrink-0">
                            {p.stock} left
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS TAB */}
          {activeTab === 'products' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#0B132B]">
                    Catalog &amp; Featured Product Management ({products.length})
                  </h2>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openImporter('url')}
                      className="px-3 py-1.5 border border-slate-300 hover:border-[#0B132B] bg-slate-50 hover:bg-white text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                    >
                      <Link2 className="w-3.5 h-3.5 text-[#9A6F08]" />
                      <span>Import from Link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openImporter('screenshots')}
                      className="px-3 py-1.5 border border-slate-300 hover:border-[#0B132B] bg-slate-50 hover:bg-white text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5 text-[#9A6F08]" />
                      <span>Import from Screenshots</span>
                    </button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  {products.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="text-sm text-slate-600">
                        Your catalog has no products yet. Add a product from a link or screenshots
                        and check <strong>Featured on Homepage</strong> to display it on the storefront.
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => openImporter('url')}
                          className="px-4 py-2 border border-[#0B132B] text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                        >
                          <Link2 className="w-3.5 h-3.5 text-[#9A6F08]" />
                          <span>Import from Link</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openImporter('screenshots')}
                          className="px-4 py-2 border border-[#0B132B] text-[#0B132B] text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                        >
                          <Camera className="w-3.5 h-3.5 text-[#9A6F08]" />
                          <span>Import from Screenshots</span>
                        </button>
                        <button
                          type="button"
                          onClick={openNewProductModal}
                          className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md inline-flex items-center gap-1.5"
                        >
                          <Plus className="w-3.5 h-3.5 text-[#D9B64E]" />
                          <span>Add Your First Product</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                        <tr>
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-3">Price</th>
                          <th className="py-3 px-3">Stock</th>
                          <th className="py-3 px-3">Featured</th>
                          <th className="py-3 px-3">Order</th>
                          <th className="py-3 px-3">Available</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.map((product) => (
                          <tr key={product.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {product.images[0] ? (
                                  <img
                                    src={product.images[0]}
                                    alt={product.name}
                                    referrerPolicy="no-referrer"
                                    className="w-10 h-10 rounded object-cover border border-slate-200 shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
                                    <Package className="w-4 h-4 text-slate-400" />
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <p className="font-semibold text-[#0B132B] truncate max-w-[200px]">
                                    {product.name}
                                  </p>
                                  <p className="text-[11px] text-slate-500">
                                    {product.categoryName}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                              {formatBDT(product.price)}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums">
                              {product.stock}
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickProductUpdate(product, {
                                    isFeatured: !product.isFeatured,
                                  })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                                  product.isFeatured
                                    ? 'bg-[#0B132B] text-[#D9B64E]'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {product.isFeatured ? 'Featured' : 'Standard'}
                              </button>
                            </td>
                            <td className="py-3 px-3">
                              <input
                                type="number"
                                min={1}
                                value={product.featuredOrder}
                                onChange={(e) =>
                                  handleQuickProductUpdate(product, {
                                    featuredOrder: Number(e.target.value) || 1,
                                  })
                                }
                                aria-label={`Featured order for ${product.name}`}
                                className="w-14 px-2 py-1 border border-slate-300 rounded font-mono tabular-nums text-xs"
                              />
                            </td>
                            <td className="py-3 px-3">
                              <button
                                type="button"
                                onClick={() =>
                                  handleQuickProductUpdate(product, {
                                    isAvailable: !product.isAvailable,
                                  })
                                }
                                className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                                  product.isAvailable
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-red-50 text-red-700'
                                }`}
                              >
                                {product.isAvailable ? 'Active' : 'Hidden'}
                              </button>
                            </td>
                            <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => {
                                  setIsNewProduct(false);
                                  setProductFormError(null);
                                  setColorsInput((product.colors || []).join(', '));
                                  setExtraImagesInput((product.images || []).slice(1).join('\n'));
                                  setShowcaseImagesInput((product.showcaseImages || []).join('\n'));
                                  setExtractedAssets([]);
                                  setExtractionNote(null);
                                  setEditingProduct(JSON.parse(JSON.stringify(product)));
                                }}
                                aria-label={`Edit ${product.name}`}
                                className="p-1.5 text-slate-600 hover:text-[#0B132B]"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProduct(product)}
                                aria-label={`Delete ${product.name}`}
                                className="p-1.5 text-slate-500 hover:text-red-600"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>

              {/* Category Management */}
              <form
                onSubmit={handleCreateCategory}
                className="bg-white border border-slate-200 rounded-lg p-5 space-y-3"
              >
                <h3 className="text-sm font-bold text-[#0B132B]">Add Product Category</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="text"
                    required
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    placeholder="Category Name"
                    className="px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                  <input
                    type="text"
                    value={newCategoryDesc}
                    onChange={(e) => setNewCategoryDesc(e.target.value)}
                    placeholder="Short Description"
                    className="px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
                  >
                    Create Category
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* ORDERS TAB */}
          {activeTab === 'orders' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-[#0B132B]">
                  Order Management ({orders.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="py-3 px-4">Order ID</th>
                      <th className="py-3 px-3">Customer</th>
                      <th className="py-3 px-3">Total</th>
                      <th className="py-3 px-3">Order Status</th>
                      <th className="py-3 px-3">Payment Status</th>
                      <th className="py-3 px-4 text-right">Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map((order) => (
                      <tr key={order.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-mono font-semibold text-[#0B132B]">
                          {order.orderNumber}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-[#0B132B]">{order.customerName}</p>
                          <p className="text-[11px] text-slate-500">{order.city}</p>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums font-bold">
                          {formatBDT(order.totalAmount)}
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={order.orderStatus}
                            onChange={(e) =>
                              handleOrderStatusChange(
                                order.id,
                                e.target.value as OrderStatus,
                                undefined
                              )
                            }
                            aria-label={`Order status for ${order.orderNumber}`}
                            className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                          >
                            {(
                              [
                                'pending',
                                'confirmed',
                                'processing',
                                'shipped',
                                'delivered',
                                'cancelled',
                              ] as OrderStatus[]
                            ).map((st) => (
                              <option key={st} value={st}>
                                {getOrderStatusLabel(st)}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3">
                          <select
                            value={order.paymentStatus}
                            onChange={(e) =>
                              handleOrderStatusChange(
                                order.id,
                                undefined,
                                e.target.value as PaymentStatus
                              )
                            }
                            aria-label={`Payment status for ${order.orderNumber}`}
                            className="px-2 py-1 border border-slate-300 rounded text-xs bg-white"
                          >
                            <option value="unpaid">Unpaid</option>
                            <option value="pending_verification">Pending Verification</option>
                            <option value="paid">Paid</option>
                            <option value="refunded">Refunded</option>
                          </select>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedOrder(order)}
                            className="text-xs font-semibold text-[#9A6F08] hover:underline"
                          >
                            Inspect
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* CUSTOMERS TAB */}
          {activeTab === 'customers' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-[#0B132B]">
                  Registered Customers ({customers.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase">
                    <tr>
                      <th className="py-3 px-4">Customer</th>
                      <th className="py-3 px-3">Phone</th>
                      <th className="py-3 px-3">Orders</th>
                      <th className="py-3 px-3">Total Spent</th>
                      <th className="py-3 px-4 text-right">Account Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {customers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0B132B]">{c.name}</p>
                          <p className="text-[11px] text-slate-500">{c.email}</p>
                        </td>
                        <td className="py-3 px-3 text-slate-600">{c.phone || '—'}</td>
                        <td className="py-3 px-3 font-mono tabular-nums">{c.orderCount}</td>
                        <td className="py-3 px-3 font-mono tabular-nums font-semibold">
                          {formatBDT(c.totalSpent)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              await adminApi.toggleCustomerStatus(c.id, !c.isActive);
                              loadAllAdminData();
                              showToast(`Updated ${c.name} status.`);
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-semibold ${
                              c.isActive
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {c.isActive ? 'Active' : 'Suspended'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* PROMOTIONS & NEWSLETTER TAB */}
          {activeTab === 'promotions' && (
            <div className="space-y-6">
              {promotions.map((promo) => (
                <div
                  key={promo.id}
                  className="bg-white border border-slate-200 rounded-lg p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-[#0B132B]">
                      Homepage Promotional Banner
                    </h2>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold">
                      <input
                        type="checkbox"
                        checked={promo.isActive}
                        onChange={async (e) => {
                          await adminApi.updatePromotion(promo.id, {
                            isActive: e.target.checked,
                          });
                          loadAllAdminData();
                          refreshStoreData();
                        }}
                      />
                      <span>Active</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      value={promo.title}
                      onChange={(e) =>
                        setPromotions((prev) =>
                          prev.map((p) =>
                            p.id === promo.id ? { ...p, title: e.target.value } : p
                          )
                        )
                      }
                      placeholder="Banner Headline"
                      className="px-3 py-2 border border-slate-300 rounded-md text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={promo.discountCode}
                        onChange={(e) =>
                          setPromotions((prev) =>
                            prev.map((p) =>
                              p.id === promo.id
                                ? { ...p, discountCode: e.target.value.toUpperCase() }
                                : p
                            )
                          )
                        }
                        placeholder="Promo Code"
                        className="px-3 py-2 border border-slate-300 rounded-md text-xs font-mono"
                      />
                      <input
                        type="number"
                        min={0}
                        max={80}
                        value={promo.discountPercent}
                        onChange={(e) =>
                          setPromotions((prev) =>
                            prev.map((p) =>
                              p.id === promo.id
                                ? { ...p, discountPercent: Number(e.target.value) || 0 }
                                : p
                            )
                          )
                        }
                        placeholder="Discount %"
                        className="px-3 py-2 border border-slate-300 rounded-md text-xs font-mono"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={promo.subtitle}
                    onChange={(e) =>
                      setPromotions((prev) =>
                        prev.map((p) =>
                          p.id === promo.id ? { ...p, subtitle: e.target.value } : p
                        )
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      await adminApi.updatePromotion(promo.id, promo);
                      await Promise.all([loadAllAdminData(), refreshStoreData()]);
                      showToast('Promotion updated.');
                    }}
                    className="px-4 py-2 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
                  >
                    Save Promotion
                  </button>
                </div>
              ))}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <h3 className="text-sm font-bold text-[#0B132B] mb-3 flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#9A6F08]" />
                    <span>Newsletter Subscribers ({subscribers.length})</span>
                  </h3>
                  <div className="divide-y divide-slate-100 text-xs max-h-60 overflow-y-auto">
                    {subscribers.map((sub) => (
                      <div key={sub.id} className="py-2 flex items-center justify-between">
                        <span className="text-slate-700">{sub.email}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.removeSubscriber(sub.id);
                            loadAllAdminData();
                          }}
                          className="text-slate-400 hover:text-red-600"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5">
                  <h3 className="text-sm font-bold text-[#0B132B] mb-3">
                    Contact &amp; Product Inquiries ({messages.length})
                  </h3>
                  {messages.length === 0 ? (
                    <p className="text-xs text-slate-500">No support inquiries received yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto">
                      {messages.map((m) => (
                        <div key={m.id} className="py-3 space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[#0B132B]">
                                {m.subject} · {m.name}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                {m.email}
                                {m.productName ? ` · Product: ${m.productName}` : ''} ·{' '}
                                {new Date(m.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  const nextStatus = m.status === 'resolved' ? 'new' : 'resolved';
                                  await adminApi.updateMessageStatus(m.id, nextStatus);
                                  loadAllAdminData();
                                }}
                                className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  m.status === 'resolved'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-[#9A6F08]'
                                }`}
                              >
                                {m.status === 'resolved' ? 'Resolved' : 'Mark Resolved'}
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminApi.deleteMessage(m.id);
                                  loadAllAdminData();
                                  showToast('Inquiry deleted.');
                                }}
                                className="text-slate-400 hover:text-red-600"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          <p className="text-slate-600">{m.message}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg p-5">
                <h3 className="text-sm font-bold text-[#0B132B] mb-3">
                  Customer Reviews &amp; Testimonials ({reviews.length})
                </h3>
                {reviews.length === 0 ? (
                  <p className="text-xs text-slate-500">No reviews or testimonials stored.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs max-h-72 overflow-y-auto">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="py-2.5 flex items-start justify-between gap-4">
                        <div className="space-y-0.5">
                          <p className="font-semibold text-[#0B132B]">
                            {rev.authorName} · {rev.rating}/5 ★{' '}
                            {rev.isDemo ? '(Demo Sample)' : ''}
                          </p>
                          <p className="text-slate-600">{rev.comment}</p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminApi.deleteReview(rev.id);
                            await Promise.all([loadAllAdminData(), refreshStoreData()]);
                            showToast('Review removed.');
                          }}
                          className="text-slate-400 hover:text-red-600 shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && settingsForm && (
            <form
              onSubmit={handleSaveSettings}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-6"
            >
              <h2 className="text-base font-bold text-[#0B132B]">
                Store Identity, Delivery &amp; Policies
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Store Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.storeName}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storeName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Brand Tagline
                  </label>
                  <input
                    type="text"
                    value={settingsForm.tagline}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, tagline: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Support Email
                  </label>
                  <input
                    type="email"
                    value={settingsForm.contactEmail}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Support Phone
                  </label>
                  <input
                    type="text"
                    value={settingsForm.contactPhone}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, contactPhone: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Business Address
                  </label>
                  <input
                    type="text"
                    value={settingsForm.contactAddress}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, contactAddress: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Announcement Bar Messages (one per line)
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.announcementMessages.join('\n')}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      announcementMessages: e.target.value.split('\n'),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Dhaka Delivery Charge (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.deliveryChargeDhaka}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deliveryChargeDhaka: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Outside Dhaka Charge (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.deliveryChargeOutside}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        deliveryChargeOutside: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Free Delivery Threshold (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={settingsForm.freeDeliveryThreshold}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        freeDeliveryThreshold: Number(e.target.value) || 0,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs font-mono"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-[#0B132B]">Payment Methods</p>
                {settingsForm.paymentMethods.map((pm, idx) => (
                  <div
                    key={pm.id}
                    className="p-3 border border-slate-200 rounded-md flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <label className="flex items-center gap-2 font-semibold text-[#0B132B]">
                      <input
                        type="checkbox"
                        checked={pm.enabled}
                        onChange={(e) => {
                          const next = [...settingsForm.paymentMethods];
                          next[idx] = { ...pm, enabled: e.target.checked };
                          setSettingsForm({ ...settingsForm, paymentMethods: next });
                        }}
                      />
                      <span>{pm.name}</span>
                    </label>
                    <span className="text-slate-500">{pm.description}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-4 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-[#0B132B]">
                  Legal &amp; Store Policies
                </p>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Privacy Policy
                  </label>
                  <textarea
                    rows={5}
                    value={settingsForm.policies.privacy}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        policies: { ...settingsForm.policies, privacy: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Terms and Conditions (Trademark &amp; Store Rules)
                  </label>
                  <textarea
                    rows={5}
                    value={settingsForm.policies.terms}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        policies: { ...settingsForm.policies, terms: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Return and Refund Policy
                  </label>
                  <textarea
                    rows={3}
                    value={settingsForm.policies.returns}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        policies: { ...settingsForm.policies, returns: e.target.value },
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <p className="text-xs font-bold text-[#0B132B]">
                  Default Seller Information (Product Details → Seller Info Tab)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {(
                    [
                      { key: 'sellerId', label: 'Seller Id' },
                      { key: 'name', label: 'Seller Name' },
                      { key: 'storeName', label: 'Store Name' },
                      { key: 'level', label: 'Level' },
                      { key: 'deliveryScore', label: 'Delivery Score' },
                      { key: 'itemScore', label: 'Item Score' },
                      { key: 'serviceScore', label: 'Service Score' },
                    ] as { key: keyof ProductSellerInfo; label: string }[]
                  ).map((field) => (
                    <div key={field.key}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {field.label}
                      </label>
                      <input
                        type="text"
                        value={settingsForm.defaultSellerInfo?.[field.key] ?? ''}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            defaultSellerInfo: {
                              sellerId: settingsForm.defaultSellerInfo?.sellerId ?? '',
                              name: settingsForm.defaultSellerInfo?.name ?? '',
                              storeName: settingsForm.defaultSellerInfo?.storeName ?? '',
                              level: settingsForm.defaultSellerInfo?.level ?? '',
                              deliveryScore: settingsForm.defaultSellerInfo?.deliveryScore ?? '',
                              itemScore: settingsForm.defaultSellerInfo?.itemScore ?? '',
                              serviceScore: settingsForm.defaultSellerInfo?.serviceScore ?? '',
                              [field.key]: e.target.value,
                            },
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-md text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="px-6 py-2.5 bg-[#0B132B] text-white text-xs font-semibold rounded-md"
              >
                Save Store Settings
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Product Add/Edit Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Product Editor"
        >
          <form
            onSubmit={handleSaveProduct}
            className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-4 border border-slate-200 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3 gap-2">
              <h2 className="text-lg font-bold text-[#0B132B] truncate">
                {isNewProduct ? 'Add New Product' : `Edit ${editingProduct.name}`}
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    openImporter('url');
                  }}
                  className="px-2.5 py-1.5 border border-slate-300 hover:border-[#0B132B] rounded text-[11px] font-semibold text-[#0B132B] inline-flex items-center gap-1"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#9A6F08]" />
                  <span>Auto-Fill from Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingProduct(null);
                    openImporter('screenshots');
                  }}
                  className="px-2.5 py-1.5 border border-slate-300 hover:border-[#0B132B] rounded text-[11px] font-semibold text-[#0B132B] inline-flex items-center gap-1"
                >
                  <Camera className="w-3.5 h-3.5 text-[#9A6F08]" />
                  <span>Auto-Fill from SS</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  aria-label="Close product editor"
                  className="p-1 text-slate-500 hover:text-[#0B132B]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {extractionNote && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-md flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <div>
                  <p className="font-semibold">Imported Product Draft</p>
                  <p className="text-[11px] mt-0.5">{extractionNote}</p>
                </div>
              </div>
            )}

            {productFormError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
                {productFormError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.name || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, name: e.target.value })
                  }
                  placeholder="e.g. Meridian Chronograph Watch"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Category *
                </label>
                <select
                  required
                  value={editingProduct.categoryId || categories[0]?.id || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Price (BDT ৳) *
                </label>
                <input
                  type="number"
                  required
                  min={1}
                  value={editingProduct.price ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      price: e.target.value === '' ? undefined : Number(e.target.value),
                    })
                  }
                  placeholder="e.g. 4500"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Original Price (Optional ৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingProduct.originalPrice ?? ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      originalPrice: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Stock Quantity *
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  value={editingProduct.stock ?? 0}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      stock: Number(e.target.value),
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  SKU
                </label>
                <input
                  type="text"
                  value={editingProduct.sku || ''}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, sku: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Colors / Finishes (comma-separated)
                </label>
                <input
                  type="text"
                  value={colorsInput}
                  onChange={(e) => setColorsInput(e.target.value)}
                  placeholder="Midnight Black, Silver"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Featured Display Order
                </label>
                <input
                  type="number"
                  min={1}
                  value={editingProduct.featuredOrder ?? 1}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      featuredOrder: Number(e.target.value) || 1,
                    })
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </div>
            </div>

            <div className="text-xs space-y-2">
              <label className="block font-semibold text-slate-700">
                Short Description
              </label>
              <input
                type="text"
                value={editingProduct.shortDescription || ''}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    shortDescription: e.target.value,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>

            <div className="text-xs space-y-2">
              <label className="block font-semibold text-slate-700">
                Full Description
              </label>
              <textarea
                rows={3}
                value={editingProduct.description || ''}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, description: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>

            {/* Image Upload & URL */}
            <div className="text-xs space-y-2">
              <label className="block font-semibold text-slate-700">
                Product Image URL or Upload
              </label>
              <div className="flex flex-wrap gap-2 items-center">
                <input
                  type="text"
                  value={(editingProduct.images && editingProduct.images[0]) || ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      images: [e.target.value, ...(editingProduct.images || []).slice(1)],
                    })
                  }
                  placeholder="/src/assets/images/... or /uploads/..."
                  className="flex-1 px-3 py-2 border border-slate-300 rounded-md"
                />
                <label className="px-3 py-2 border border-slate-300 rounded-md cursor-pointer hover:bg-slate-50 inline-flex items-center gap-1.5 font-semibold">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingImage ? 'Uploading...' : 'Upload Image'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {editingProduct.images?.[0] && (
                <div className="pt-1 flex items-center gap-3">
                  <img
                    src={editingProduct.images[0]}
                    alt="Preview"
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 rounded object-cover border border-slate-200"
                  />
                  <span className="text-[11px] text-slate-500 truncate max-w-xs">
                    {editingProduct.images[0]}
                  </span>
                </div>
              )}

              {extractedAssets.length > 0 && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-md space-y-2">
                  <p className="text-[11px] font-bold text-[#0B132B]">
                    Imported Product Images (click to include/exclude from Gallery or Showcase Tab)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {extractedAssets.map((asset) => {
                      const currentGallery = [
                        (editingProduct.images && editingProduct.images[0]) || '',
                        ...extraImagesInput
                          .split('\n')
                          .map((u) => u.trim())
                          .filter(Boolean),
                      ].filter(Boolean);
                      const currentShowcase = showcaseImagesInput
                        .split('\n')
                        .map((u) => u.trim())
                        .filter(Boolean);

                      const inGallery = currentGallery.includes(asset.url);
                      const inShowcase = currentShowcase.includes(asset.url);

                      const toggleGallery = () => {
                        const next = inGallery
                          ? currentGallery.filter((u) => u !== asset.url)
                          : [...currentGallery, asset.url];
                        setEditingProduct({
                          ...editingProduct,
                          images: [next[0] || '', ...next.slice(1)],
                        });
                        setExtraImagesInput(next.slice(1).join('\n'));
                      };

                      const toggleShowcase = () => {
                        const next = inShowcase
                          ? currentShowcase.filter((u) => u !== asset.url)
                          : [...currentShowcase, asset.url];
                        setShowcaseImagesInput(next.join('\n'));
                      };

                      return (
                        <div
                          key={`${asset.index}-${asset.url}`}
                          className="border border-slate-200 rounded bg-white p-2 space-y-1.5"
                        >
                          <div className="relative">
                            <img
                              src={asset.url}
                              alt={asset.label}
                              className="w-full h-20 object-contain bg-slate-50 rounded"
                            />
                            <span className="absolute top-1 left-1 px-1.5 py-0.5 bg-[#0B132B]/85 text-white text-[9px] rounded uppercase">
                              {asset.role.replace('_', ' ')}
                            </span>
                            {asset.cropApplied && (
                              <span className="absolute top-1 right-1 px-1.5 py-0.5 bg-emerald-600 text-white text-[9px] rounded">
                                Cropped
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] text-slate-600 truncate" title={asset.label}>
                            {asset.label}
                          </p>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={toggleGallery}
                              className={`flex-1 py-1 rounded text-[10px] font-semibold border ${
                                inGallery
                                  ? 'bg-[#0B132B] text-white border-[#0B132B]'
                                  : 'bg-white text-slate-600 border-slate-300'
                              }`}
                            >
                              {inGallery ? '✓ Gallery' : '+ Gallery'}
                            </button>
                            <button
                              type="button"
                              onClick={toggleShowcase}
                              className={`flex-1 py-1 rounded text-[10px] font-semibold border ${
                                inShowcase
                                  ? 'bg-[#C59B27] text-[#0B132B] border-[#C59B27]'
                                  : 'bg-white text-slate-600 border-slate-300'
                              }`}
                            >
                              {inShowcase ? '✓ Tab Img' : '+ Tab Img'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Additional Gallery URLs (one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={extraImagesInput}
                    onChange={(e) => setExtraImagesInput(e.target.value)}
                    placeholder="/assets/products/..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono text-[11px]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Showcase Tab Images (PRODUCT IMAGES tab, one per line)
                  </label>
                  <textarea
                    rows={3}
                    value={showcaseImagesInput}
                    onChange={(e) => setShowcaseImagesInput(e.target.value)}
                    placeholder="Leave blank to reuse main gallery images"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono text-[11px]"
                  />
                </div>
              </div>
            </div>

            {/* Specifications */}
            <div className="text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="font-semibold text-slate-700">
                  Product Specifications (SPECIFICATION tab)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => applySpecTemplate('watch')}
                    className="px-2 py-1 border border-slate-200 hover:border-[#0B132B] rounded text-[11px] font-medium text-slate-700"
                  >
                    + Watch Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => applySpecTemplate('bag')}
                    className="px-2 py-1 border border-slate-200 hover:border-[#0B132B] rounded text-[11px] font-medium text-slate-700"
                  >
                    + Bag Preset
                  </button>
                  <button
                    type="button"
                    onClick={() => applySpecTemplate('gadget')}
                    className="px-2 py-1 border border-slate-200 hover:border-[#0B132B] rounded text-[11px] font-medium text-slate-700"
                  >
                    + Gadget Preset
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProduct({
                        ...editingProduct,
                        specifications: [
                          ...(editingProduct.specifications || []),
                          { id: `sp-${Date.now()}`, label: '', value: '' },
                        ],
                      })
                    }
                    className="text-[#9A6F08] font-semibold"
                  >
                    + Add Row
                  </button>
                </div>
              </div>
              <div className="max-h-56 overflow-y-auto space-y-2 pr-1">
                {(editingProduct.specifications || []).map((spec: ProductSpecification, idx: number) => (
                  <div key={spec.id || idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      placeholder="Label (e.g. Brand, Material)"
                      value={spec.label}
                      onChange={(e) => {
                        const next = [...(editingProduct.specifications || [])];
                        next[idx] = { ...spec, label: e.target.value };
                        setEditingProduct({ ...editingProduct, specifications: next });
                      }}
                      className="col-span-5 px-2.5 py-1.5 border border-slate-300 rounded"
                    />
                    <input
                      type="text"
                      placeholder="Value"
                      value={spec.value}
                      onChange={(e) => {
                        const next = [...(editingProduct.specifications || [])];
                        next[idx] = { ...spec, value: e.target.value };
                        setEditingProduct({ ...editingProduct, specifications: next });
                      }}
                      className="col-span-6 px-2.5 py-1.5 border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      aria-label={`Remove specification row ${idx + 1}`}
                      onClick={() => {
                        const next = (editingProduct.specifications || []).filter(
                          (_s, i) => i !== idx
                        );
                        setEditingProduct({ ...editingProduct, specifications: next });
                      }}
                      className="col-span-1 p-1.5 text-slate-400 hover:text-red-600 flex justify-center"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Seller Info Override */}
            <div className="text-xs space-y-2 pt-2 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <label className="font-semibold text-slate-700">
                  Seller Info (SELLER INFO tab — leave blank for store default)
                </label>
                {editingProduct.sellerInfo && (
                  <button
                    type="button"
                    onClick={() => setEditingProduct({ ...editingProduct, sellerInfo: null })}
                    className="text-[11px] text-slate-500 hover:text-red-600"
                  >
                    Use Store Default
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { key: 'sellerId', label: 'Id' },
                    { key: 'name', label: 'Name' },
                    { key: 'storeName', label: 'Store Name' },
                    { key: 'level', label: 'Level' },
                    { key: 'deliveryScore', label: 'Delivery Score' },
                    { key: 'itemScore', label: 'Item Score' },
                    { key: 'serviceScore', label: 'Service Score' },
                  ] as { key: keyof ProductSellerInfo; label: string }[]
                ).map((field) => (
                  <input
                    key={field.key}
                    type="text"
                    placeholder={field.label}
                    value={editingProduct.sellerInfo?.[field.key] ?? ''}
                    onChange={(e) => {
                      const prev = editingProduct.sellerInfo ?? {
                        sellerId: '',
                        name: '',
                        storeName: '',
                        level: '',
                        deliveryScore: '',
                        itemScore: '',
                        serviceScore: '',
                      };
                      setEditingProduct({
                        ...editingProduct,
                        sellerInfo: { ...prev, [field.key]: e.target.value },
                      });
                    }}
                    className="px-2.5 py-1.5 border border-slate-300 rounded"
                  />
                ))}
              </div>
            </div>

            <div className="space-y-1.5 pt-2">
              <div className="flex flex-wrap gap-4 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isFeatured)}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        isFeatured: e.target.checked,
                      })
                    }
                  />
                  <span>Featured on Homepage</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(editingProduct.isBestSeller)}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        isBestSeller: e.target.checked,
                      })
                    }
                  />
                  <span>Best Seller</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={editingProduct.isAvailable !== false}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        isAvailable: e.target.checked,
                      })
                    }
                  />
                  <span>Available in Store</span>
                </label>
              </div>
              <p className="text-[11px] text-slate-500">
                Products appear in the Homepage Featured Products section when both &ldquo;Featured on Homepage&rdquo; and &ldquo;Available in Store&rdquo; are checked.
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="px-4 py-2 border border-slate-300 rounded-md text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingProduct}
                className="px-5 py-2 bg-[#0B132B] text-white rounded-md text-xs font-semibold disabled:opacity-50"
              >
                {savingProduct
                  ? 'Saving...'
                  : isNewProduct
                    ? 'Create Product'
                    : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order Inspect Modal */}
      {selectedOrder && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Order ${selectedOrder.orderNumber}`}
        >
          <div className="bg-white rounded-lg max-w-lg w-full p-6 space-y-4 border border-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="font-mono text-base font-bold text-[#0B132B]">
                {selectedOrder.orderNumber}
              </h2>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>
            <div className="text-xs space-y-1 text-slate-700">
              <p>
                <strong>Customer:</strong> {selectedOrder.customerName} (
                {selectedOrder.customerPhone})
              </p>
              <p>
                <strong>Email:</strong> {selectedOrder.customerEmail}
              </p>
              <p>
                <strong>Address:</strong> {selectedOrder.deliveryAddress},{' '}
                {selectedOrder.city}
              </p>
              <p>
                <strong>Payment:</strong>{' '}
                {selectedOrder.paymentMethod.replace('_', ' ').toUpperCase()}{' '}
                {selectedOrder.paymentReference
                  ? `· Ref: ${selectedOrder.paymentReference}`
                  : ''}
              </p>
            </div>
            <div className="border-t border-b border-slate-200 py-3 divide-y divide-slate-100 text-xs">
              {selectedOrder.items.map((item, i) => (
                <div key={i} className="py-2 flex justify-between">
                  <span>
                    {item.productName} × {item.quantity}
                  </span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatBDT(item.lineTotal)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between text-sm font-bold text-[#0B132B]">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {formatBDT(selectedOrder.totalAmount)}
              </span>
            </div>
            {(selectedOrder.statusHistory?.length || selectedOrder.paymentStatusHistory?.length) ? (
              <div className="border-t border-slate-200 pt-3 space-y-2 text-[11px] text-slate-600">
                {selectedOrder.paymentStatusHistory && selectedOrder.paymentStatusHistory.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#0B132B] mb-1">Payment Status History</p>
                    <ul className="space-y-1">
                      {selectedOrder.paymentStatusHistory.map((entry, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span className="capitalize">
                            {entry.previousStatus ? `${entry.previousStatus.replace('_', ' ')} → ` : ''}
                            <strong>{entry.newStatus.replace('_', ' ')}</strong>
                          </span>
                          <span className="text-slate-400">
                            {new Date(entry.changedAt).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {selectedOrder.statusHistory && selectedOrder.statusHistory.length > 0 && (
                  <div>
                    <p className="font-semibold text-[#0B132B] mb-1">Order Status History</p>
                    <ul className="space-y-1">
                      {selectedOrder.statusHistory.map((entry, idx) => (
                        <li key={idx} className="flex justify-between gap-2">
                          <span className="capitalize">
                            {entry.previousStatus ? `${getOrderStatusLabel(entry.previousStatus)} → ` : ''}
                            <strong>{getOrderStatusLabel(entry.newStatus)}</strong>
                          </span>
                          <span className="text-slate-400">
                            {new Date(entry.changedAt).toLocaleString()}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        </div>
      )}

      {/* Smart Product Importer Modal (Screenshots & URL) */}
      <ScreenshotImportModal
        isOpen={showScreenshotImporter}
        initialMode={importerMode}
        categories={categories}
        onClose={() => setShowScreenshotImporter(false)}
        onDraftReady={handleDraftFromImporter}
      />
    </div>
  );
};
