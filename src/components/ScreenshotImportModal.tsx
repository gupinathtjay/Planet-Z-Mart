import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardPaste,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { adminApi } from '../services/api';
import type { Category } from '../types/store';
import type { ExtractedProductDraft } from '../utils/productImport';

export type ProductImporterMode = 'screenshots' | 'url';

interface SelectedScreenshot {
  id: string;
  file: File;
  previewUrl: string;
}

interface ScreenshotImportModalProps {
  isOpen: boolean;
  initialMode?: ProductImporterMode;
  categories: Category[];
  onClose: () => void;
  onDraftReady: (
    draft: ExtractedProductDraft,
    options?: { saveImmediately?: boolean; sourceMode?: ProductImporterMode }
  ) => Promise<void> | void;
}

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_SCREENSHOTS = 10;

export const ScreenshotImportModal: React.FC<ScreenshotImportModalProps> = ({
  isOpen,
  initialMode = 'screenshots',
  categories,
  onClose,
  onDraftReady,
}) => {
  const [mode, setMode] = useState<ProductImporterMode>(initialMode);
  const [screenshots, setScreenshots] = useState<SelectedScreenshot[]>([]);
  const [productUrl, setProductUrl] = useState('');
  const [featuresText, setFeaturesText] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [priceInput, setPriceInput] = useState('');
  const [stockInput, setStockInput] = useState('10');
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const screenshotsRef = useRef<SelectedScreenshot[]>([]);
  screenshotsRef.current = screenshots;

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setError(null);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    return () => {
      for (const item of screenshotsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !analyzing) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, analyzing, onClose]);

  if (!isOpen) return null;

  const appendFiles = (incoming: FileList | File[]) => {
    setError(null);
    const list = Array.from(incoming);
    const valid: SelectedScreenshot[] = [];
    const rejectedNames: string[] = [];

    for (const file of list) {
      if (!ACCEPTED_TYPES.has(file.type)) {
        rejectedNames.push(file.name);
        continue;
      }
      if (file.size > 8 * 1024 * 1024) {
        rejectedNames.push(`${file.name} (>8MB)`);
        continue;
      }
      valid.push({
        id: `ss-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }

    if (rejectedNames.length > 0) {
      setError(
        `Skipped unsupported/oversized file(s): ${rejectedNames.join(', ')}. Use JPG, PNG, or WebP up to 8MB.`
      );
    }

    setScreenshots((prev) => {
      const merged = [...prev, ...valid];
      if (merged.length > MAX_SCREENSHOTS) {
        for (const extra of merged.slice(MAX_SCREENSHOTS)) {
          URL.revokeObjectURL(extra.previewUrl);
        }
        setError(`Maximum ${MAX_SCREENSHOTS} screenshots allowed per import.`);
        return merged.slice(0, MAX_SCREENSHOTS);
      }
      return merged;
    });
  };

  const handleRemoveScreenshot = (id: string) => {
    setScreenshots((prev) => {
      const target = prev.find((s) => s.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((s) => s.id !== id);
    });
  };

  const handleResetForm = () => {
    for (const item of screenshots) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setScreenshots([]);
    setProductUrl('');
    setFeaturesText('');
    setCategoryId('');
    setPriceInput('');
    setStockInput('10');
    setError(null);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    if (mode !== 'screenshots') return;
    const items = e.clipboardData?.items;
    if (!items) return;
    const pastedImages: File[] = [];
    for (const item of Array.from(items)) {
      if (item.kind === 'file' && item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          const ext = file.type.split('/')[1] || 'png';
          pastedImages.push(
            new File([file], `pasted-screenshot-${Date.now()}.${ext}`, {
              type: file.type,
            })
          );
        }
      }
    }
    if (pastedImages.length > 0) {
      e.preventDefault();
      appendFiles(pastedImages);
    }
  };

  const handleRunImport = async (saveImmediately: boolean) => {
    setError(null);

    if (mode === 'url') {
      const cleanUrl = productUrl.trim();
      if (!cleanUrl) {
        setError('Please enter a product link or website URL.');
        return;
      }

      setAnalyzing(true);
      try {
        const parsedPrice = priceInput.trim() ? Number(priceInput.trim()) : undefined;
        const parsedStock = stockInput.trim() ? Number(stockInput.trim()) : undefined;
        const res = await adminApi.extractProductFromUrl({
          url: cleanUrl,
          features: featuresText.trim() || undefined,
          categoryId: categoryId || undefined,
          price: parsedPrice && parsedPrice > 0 ? parsedPrice : undefined,
          stock:
            parsedStock !== undefined && Number.isInteger(parsedStock) && parsedStock >= 0
              ? parsedStock
              : undefined,
        });
        await onDraftReady(res.draft, { saveImmediately, sourceMode: 'url' });
        handleResetForm();
      } catch (err) {
        setError((err as Error).message || 'Failed to extract product from link.');
      } finally {
        setAnalyzing(false);
      }
      return;
    }

    if (screenshots.length === 0 && featuresText.trim().length < 5) {
      setError(
        'Please upload at least one product screenshot or describe the product features.'
      );
      return;
    }

    const formData = new FormData();
    for (const item of screenshots) {
      formData.append('screenshots', item.file);
    }
    formData.append('features', featuresText.trim());
    if (categoryId) formData.append('categoryId', categoryId);
    if (priceInput.trim()) formData.append('price', priceInput.trim());
    if (stockInput.trim()) formData.append('stock', stockInput.trim());

    setAnalyzing(true);
    try {
      const res = await adminApi.extractProductFromScreenshots(formData);
      await onDraftReady(res.draft, { saveImmediately, sourceMode: 'screenshots' });
      handleResetForm();
    } catch (err) {
      setError((err as Error).message || 'Failed to analyze screenshots.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await handleRunImport(mode === 'url');
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !analyzing) onClose();
      }}
      onPaste={handlePaste}
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Smart Product Importer"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-lg max-w-3xl w-full max-h-[92vh] overflow-y-auto p-6 space-y-5 border border-slate-200 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#9A6F08]">
              {mode === 'url' ? (
                <Link2 className="w-3.5 h-3.5" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
              <span>Smart Product Importer</span>
            </div>
            <h2 className="text-lg font-bold text-[#0B132B]">
              {mode === 'url'
                ? 'Import Product Directly from a Website Link'
                : 'Turn Product Screenshots & Features Into a Live Listing'}
            </h2>
            <p className="text-xs text-slate-600">
              {mode === 'url'
                ? 'Paste any product page URL to extract its images, specifications, and descriptions straight into your catalog. You can edit price, stock, and details anytime afterward.'
                : 'Upload product photos, specification tables, or seller screenshots along with feature notes to extract specs, write retail copy, and build a product draft.'}
            </p>
          </div>
          <button
            type="button"
            disabled={analyzing}
            onClick={onClose}
            aria-label="Close product importer"
            className="p-1.5 text-slate-500 hover:text-[#0B132B] disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-3" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'screenshots'}
            disabled={analyzing}
            onClick={() => {
              setMode('screenshots');
              setError(null);
            }}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'screenshots'
                ? 'bg-[#0B132B] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera className="w-3.5 h-3.5 text-[#D9B64E]" />
            <span>From Screenshots</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'url'}
            disabled={analyzing}
            onClick={() => {
              setMode('url');
              setError(null);
            }}
            className={`px-3.5 py-2 rounded-md text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
              mode === 'url'
                ? 'bg-[#0B132B] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5 text-[#D9B64E]" />
            <span>From Product Link / URL</span>
          </button>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-md">
            {error}
          </div>
        )}

        {mode === 'url' ? (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#0B132B]">
                1. Product Link or Website URL *
              </label>
              <div className="relative">
                <Globe className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  placeholder="https://example.com/product/smart-watch-pro"
                  className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-md text-xs focus:outline-none focus:border-[#0B132B]"
                />
              </div>
              <p className="text-[11px] text-slate-500">
                Fetches product title, gallery images, specifications, and descriptions from the
                linked page. (Note: login-protected or anti-bot pages can be imported via{' '}
                <button
                  type="button"
                  onClick={() => setMode('screenshots')}
                  className="underline font-semibold text-[#9A6F08]"
                >
                  From Screenshots
                </button>
                .)
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#0B132B]">
                2. Custom Features or Pricing Notes (Optional)
              </label>
              <textarea
                rows={3}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder="Optional: Add extra highlights, warranty terms, or override selling details you want included on your store listing."
                className="w-full px-3 py-2.5 border border-slate-300 rounded-md text-xs leading-relaxed focus:outline-none focus:border-[#0B132B]"
              />
            </div>
          </div>
        ) : (
          <>
            {/* Screenshot Dropzone */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#0B132B]">
                  1. Upload Product Screenshots ({screenshots.length}/{MAX_SCREENSHOTS})
                </label>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                  <ClipboardPaste className="w-3.5 h-3.5" />
                  <span>Tip: You can also paste screenshots with Ctrl+V</span>
                </span>
              </div>

              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    appendFiles(e.dataTransfer.files);
                  }
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                  isDragging
                    ? 'border-[#C59B27] bg-amber-50/40'
                    : 'border-slate-300 hover:border-[#0B132B] bg-slate-50/70'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    if (e.target.files?.length) {
                      appendFiles(e.target.files);
                      e.target.value = '';
                    }
                  }}
                  className="hidden"
                />
                <ImagePlus className="w-8 h-8 mx-auto text-[#0B132B]/70 mb-2" />
                <p className="text-xs font-semibold text-[#0B132B]">
                  Click to select or drag &amp; drop product screenshots
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Include product photos, specification table screenshots, or seller rating cards
                  (JPG, PNG, WebP · up to 10 images)
                </p>
              </div>

              {screenshots.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-3">
                  {screenshots.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative group border border-slate-200 rounded-md overflow-hidden bg-slate-50"
                    >
                      <img
                        src={item.previewUrl}
                        alt={`Screenshot ${idx + 1}`}
                        className="w-full h-24 object-cover"
                      />
                      <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 bg-[#0B132B]/85 text-white text-[10px] font-mono rounded">
                        SS #{idx + 1}
                      </span>
                      <button
                        type="button"
                        disabled={analyzing}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveScreenshot(item.id);
                        }}
                        aria-label={`Remove screenshot ${idx + 1}`}
                        className="absolute top-1.5 right-1.5 p-1 bg-white/90 hover:bg-red-50 text-slate-700 hover:text-red-600 rounded shadow-sm"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="px-2 py-1 text-[10px] text-slate-600 truncate border-t border-slate-200 bg-white">
                        {item.file.name}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Features Text */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-[#0B132B]">
                2. Product Name, Features &amp; Selling Notes
              </label>
              <textarea
                rows={4}
                value={featuresText}
                onChange={(e) => setFeaturesText(e.target.value)}
                placeholder="Paste product title, key features, dimensions, waterproof level, strap/material details, or any notes (e.g., 'Men's classic waterproof quartz watch, 40mm dial, leather strap, black finish, BDT 1,850')"
                className="w-full px-3 py-2.5 border border-slate-300 rounded-md text-xs leading-relaxed focus:outline-none focus:border-[#0B132B]"
              />
            </div>
          </>
        )}

        {/* Optional Price / Category / Stock Overrides */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-1">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Category (Optional)
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
            >
              <option value="">Auto-detect automatically</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Selling Price BDT ৳ (Optional)
            </label>
            <input
              type="number"
              min={1}
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              placeholder="Auto or enter ৳"
              className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Initial Stock Qty
            </label>
            <input
              type="number"
              min={0}
              value={stockInput}
              onChange={(e) => setStockInput(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
            />
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-3 flex items-start gap-2.5 text-[11px] text-slate-600">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <p>
            Automatically populates <strong>Product Title</strong>,{' '}
            <strong>Short &amp; Full Descriptions</strong>,{' '}
            <strong>SPECIFICATION</strong> table rows,{' '}
            <strong>PRODUCT IMAGES</strong> gallery, and{' '}
            <strong>SELLER INFO</strong> when available — and you can edit price, stock, or any
            field manually afterward in <strong>Products &amp; Featured</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
          <button
            type="button"
            disabled={analyzing}
            onClick={onClose}
            className="px-4 py-2 border border-slate-300 rounded-md text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>

          {mode === 'url' ? (
            <>
              <button
                type="button"
                disabled={analyzing}
                onClick={() => handleRunImport(false)}
                className="px-4 py-2.5 border border-[#0B132B] bg-white hover:bg-slate-50 text-[#0B132B] rounded-md text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#9A6F08]" />
                <span>Extract &amp; Review Draft</span>
              </button>
              <button
                type="submit"
                disabled={analyzing}
                className="px-5 py-2.5 bg-[#0B132B] hover:bg-[#162244] text-white rounded-md text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
              >
                {analyzing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D9B64E]" />
                    <span>Reading Link &amp; Importing...</span>
                  </>
                ) : (
                  <>
                    <PlusCircle className="w-4 h-4 text-[#D9B64E]" />
                    <span>Import &amp; Add to Product List</span>
                  </>
                )}
              </button>
            </>
          ) : (
            <button
              type="submit"
              disabled={analyzing}
              className="px-5 py-2.5 bg-[#0B132B] hover:bg-[#162244] text-white rounded-md text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-60"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#D9B64E]" />
                  <span>Analyzing Screenshots &amp; Building Product...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#D9B64E]" />
                  <span>Extract &amp; Build Product Draft</span>
                </>
              )}
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
