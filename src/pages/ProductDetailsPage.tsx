import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Heart,
  MessageSquare,
  Minus,
  Package,
  Plus,
  ShoppingBag,
  Star,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { productsApi, storeApi } from '../services/api';
import { ProductCarousel } from '../components/ProductCarousel';
import {
  calculateDiscountPercent,
  formatBDT,
  resolveProductDetailTabs,
} from '../utils/commerce';
import type { Product, Review } from '../types/store';

interface ProductDetailsPageProps {
  slug: string;
}

type ProductDetailTab = 'specification' | 'images' | 'seller';

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ slug }) => {
  const {
    addToCart,
    toggleWishlist,
    wishlistIds,
    navigate,
    user,
    settings,
    showToast,
    refreshStoreData,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [activeDetailTab, setActiveDetailTab] = useState<ProductDetailTab>('specification');
  const [selectedColor, setSelectedColor] = useState('');
  const [quantity, setQuantity] = useState(1);

  const [reviewName, setReviewName] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [failedShowcaseUrls, setFailedShowcaseUrls] = useState<Record<string, boolean>>({});

  const [askName, setAskName] = useState(user?.name || '');
  const [askEmail, setAskEmail] = useState(user?.email || '');
  const [askMessage, setAskMessage] = useState('');
  const [askStatus, setAskStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [askFeedback, setAskFeedback] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    productsApi
      .getBySlugOrId(slug)
      .then((res) => {
        if (!active) return;
        setProduct(res.product);
        setRelated(res.related);
        setReviews(res.reviews);
        setActiveImageIndex(0);
        setActiveDetailTab('specification');
        setImageError(false);
        setFailedShowcaseUrls({});
        setSelectedColor(res.product.colors[0] ?? '');
        setQuantity(1);
      })
      .catch((err) => {
        if (active) setError((err as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <div className="animate-pulse grid grid-cols-1 lg:grid-cols-2 gap-10">
          <div className="aspect-[4/3] bg-slate-200 rounded-lg" />
          <div className="space-y-4">
            <div className="h-4 w-32 bg-slate-200 rounded" />
            <div className="h-9 w-3/4 bg-slate-200 rounded" />
            <div className="h-6 w-40 bg-slate-200 rounded" />
            <div className="h-24 w-full bg-slate-200 rounded" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl font-bold text-[#0B132B]">
          Product Not Found
        </h1>
        <p className="text-sm text-slate-600">{error || 'This product may have been removed.'}</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-5 py-2.5 bg-[#0B132B] text-white text-sm font-semibold rounded-md"
        >
          Back to Catalog
        </button>
      </div>
    );
  }

  const inStock = product.isAvailable && product.stock > 0;
  const isWishlisted = wishlistIds.includes(product.id);
  const discountPct = calculateDiscountPercent(product.price, product.originalPrice);
  const detailTabs = resolveProductDetailTabs(product, settings);

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedColor);
    navigate('/checkout');
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      const res = await productsApi.submitReview(product.id, {
        authorName: user?.name || reviewName,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviews((prev) => [res.review, ...prev]);
      setProduct(res.product);
      setReviewComment('');
      setReviewName('');
      showToast('Thank you! Your product review has been published.');
      refreshStoreData();
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleQuestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setAskStatus('sending');
    setAskFeedback('');
    try {
      const res = await storeApi.sendContactMessage({
        name: user?.name || askName,
        email: user?.email || askEmail,
        subject: `Product Inquiry: ${product.name}`,
        message: askMessage,
        productId: product.id,
        productName: product.name,
      });
      setAskStatus('sent');
      setAskFeedback(res.message);
      setAskMessage('');
      showToast('Question sent to store support.');
    } catch (err) {
      setAskStatus('error');
      setAskFeedback((err as Error).message);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-16">
      <div>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B132B] mb-6"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Catalog</span>
        </button>

        {/* Contiguous Gallery + Purchase Module */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-7 space-y-4">
            <div className="aspect-[4/3] bg-white border border-slate-200 rounded-lg overflow-hidden">
              {!imageError && (product.images[activeImageIndex] || product.images[0]) ? (
                <img
                  src={product.images[activeImageIndex] || product.images[0]}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center p-6 text-slate-400">
                  <Package className="w-12 h-12 mb-2" />
                  <span className="text-xs font-medium text-slate-600">{product.name}</span>
                </div>
              )}
            </div>

            {product.images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {product.images.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => {
                      setActiveImageIndex(idx);
                      setImageError(false);
                    }}
                    aria-label={`View image ${idx + 1}`}
                    className={`w-24 aspect-[4/3] rounded-md overflow-hidden border-2 shrink-0 ${
                      activeImageIndex === idx
                        ? 'border-[#0B132B]'
                        : 'border-slate-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Purchase Module */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs uppercase tracking-wider text-slate-500 font-medium">
                <span>{product.categoryName}</span>
                <span className="font-mono">{product.sku}</span>
              </div>

              <h1 className="font-display text-xl sm:text-2xl lg:text-[26px] font-bold text-[#0B132B] leading-snug">
                {product.name}
              </h1>

              {product.reviewCount > 0 && product.rating !== null && (
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#9A6F08]">
                  <Star className="w-3.5 h-3.5 fill-current" />
                  <span className="tabular-nums">
                    {product.rating.toFixed(1)} · {product.reviewCount} verified review
                    {product.reviewCount === 1 ? '' : 's'}
                  </span>
                </div>
              )}

              <div className="flex items-baseline gap-3 pt-2">
                <span className="text-2xl font-bold text-[#0B132B] tabular-nums">
                  {formatBDT(product.price)}
                </span>
                {product.originalPrice && product.originalPrice > product.price && (
                  <span className="text-base text-slate-400 line-through tabular-nums">
                    {formatBDT(product.originalPrice)}
                  </span>
                )}
                {discountPct > 0 && (
                  <span className="text-xs font-semibold text-[#9A6F08]">
                    Save {discountPct}%
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              {product.description}
            </p>

            {product.isDemoData && (
              <p className="text-xs text-slate-500 border border-slate-200 bg-slate-50 px-3 py-2 rounded">
                Demonstration catalog entry. Specifications and pricing can be edited by store administrators.
              </p>
            )}

            <div className="flex items-center gap-2 text-xs font-semibold">
              <span
                className={inStock ? 'text-emerald-700' : 'text-red-600'}
              >
                {inStock
                  ? `Available · ${product.stock} unit${product.stock === 1 ? '' : 's'} in stock`
                  : 'Currently Out of Stock'}
              </span>
            </div>

            {product.colors.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Selected Finish / Color:{' '}
                  <span className="font-normal text-[#0B132B]">{selectedColor}</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {product.colors.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setSelectedColor(color)}
                      className={`px-3.5 py-2 text-xs font-medium rounded-md border inline-flex items-center gap-1.5 transition-colors ${
                        selectedColor === color
                          ? 'border-[#0B132B] bg-[#0B132B] text-white'
                          : 'border-slate-300 text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {selectedColor === color && <Check className="w-3 h-3" />}
                      <span>{color}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center border border-slate-300 rounded-md h-11">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="px-3 h-full text-slate-600 hover:text-[#0B132B]"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="px-4 text-sm font-mono font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                    }
                    aria-label="Increase quantity"
                    className="px-3 h-full text-slate-600 hover:text-[#0B132B]"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => addToCart(product, quantity, selectedColor)}
                  className="flex-1 h-11 px-5 bg-[#0B132B] hover:bg-[#162244] text-white text-sm font-semibold rounded-md inline-flex items-center justify-center gap-2 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{inStock ? 'Add to Cart' : 'Out of Stock'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
                  aria-pressed={isWishlisted}
                  className={`h-11 w-11 rounded-md border flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B132B] ${
                    isWishlisted
                      ? 'bg-[#0B132B] text-[#D9B64E] border-[#0B132B]'
                      : 'border-slate-300 text-slate-700 hover:border-slate-400'
                  }`}
                >
                  <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={handleBuyNow}
                className="w-full h-11 px-5 bg-[#C59B27] hover:bg-[#D9B64E] text-[#070C1A] text-sm font-bold rounded-md transition-colors disabled:opacity-40"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Product Details Tabs: SPECIFICATION | PRODUCT IMAGES | SELLER INFO */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div
          role="tablist"
          aria-label="Product Information Sections"
          className="flex items-center justify-center gap-6 sm:gap-10 border-b border-slate-200 px-4 pt-3 overflow-x-auto"
        >
          {(
            [
              { id: 'specification', label: 'SPECIFICATION' },
              { id: 'images', label: 'PRODUCT IMAGES' },
              { id: 'seller', label: 'SELLER INFO' },
            ] as { id: ProductDetailTab; label: string }[]
          ).map((tab) => {
            const isActive = activeDetailTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setActiveDetailTab(tab.id)}
                className={`pb-3.5 text-xs sm:text-sm font-semibold tracking-wide uppercase whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#C59B27] text-[#0B132B]'
                    : 'border-transparent text-slate-500 hover:text-[#0B132B]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="p-4 sm:p-8">
          {/* SPECIFICATION TAB */}
          {activeDetailTab === 'specification' && (
            <div
              role="tabpanel"
              id="panel-specification"
              aria-labelledby="tab-specification"
            >
              {detailTabs.specifications.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  Detailed product specifications have not been added yet.
                </p>
              ) : (
                <div className="border border-slate-200 rounded-md overflow-hidden">
                  <table className="w-full border-collapse text-xs sm:text-sm">
                    <tbody>
                      {detailTabs.specifications.map((spec, idx) => (
                        <tr
                          key={spec.id || `${spec.label}-${idx}`}
                          className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFB]'}
                        >
                          <th
                            scope="row"
                            className="w-2/5 sm:w-[280px] bg-[#F2F7F6] px-4 sm:px-6 py-3.5 text-center font-semibold text-[#0B132B] border-b border-r border-slate-200/80"
                          >
                            {spec.label}
                          </th>
                          <td className="px-4 sm:px-6 py-3.5 text-slate-700 border-b border-slate-200/80">
                            {spec.value}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PRODUCT IMAGES TAB */}
          {activeDetailTab === 'images' && (
            <div
              role="tabpanel"
              id="panel-images"
              aria-labelledby="tab-images"
            >
              {detailTabs.galleryImages.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-8">
                  No additional product showcase images are available.
                </p>
              ) : (
                <div className="max-w-3xl mx-auto space-y-6">
                  {detailTabs.galleryImages.map((imgUrl, idx) => (
                    <figure
                      key={`${imgUrl}-${idx}`}
                      className="bg-[#FAFAFA] border border-slate-200 rounded-md overflow-hidden"
                    >
                      {!failedShowcaseUrls[imgUrl] ? (
                        <img
                          src={imgUrl}
                          alt={`${product.name} showcase view ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedShowcaseUrls((prev) => ({ ...prev, [imgUrl]: true }))
                          }
                          className="w-full h-auto max-h-[680px] object-contain mx-auto block"
                        />
                      ) : (
                        <div className="py-16 flex flex-col items-center justify-center text-slate-400">
                          <Package className="w-10 h-10 mb-2" />
                          <span className="text-xs text-slate-500">
                            {product.name} · View {idx + 1}
                          </span>
                        </div>
                      )}
                    </figure>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SELLER INFO TAB */}
          {activeDetailTab === 'seller' && (
            <div
              role="tabpanel"
              id="panel-seller"
              aria-labelledby="tab-seller"
            >
              <div className="border border-slate-200 rounded-md overflow-hidden">
                <table className="w-full border-collapse text-xs sm:text-sm">
                  <tbody>
                    {detailTabs.sellerRows.map((row, idx) => (
                      <tr
                        key={row.label}
                        className={idx % 2 === 0 ? 'bg-white' : 'bg-[#F8FAFB]'}
                      >
                        <th
                          scope="row"
                          className="w-2/5 sm:w-[280px] bg-[#F2F7F6] px-4 sm:px-6 py-3.5 text-center font-semibold text-[#0B132B] border-b border-r border-slate-200/80"
                        >
                          {row.label}
                        </th>
                        <td
                          className={`px-4 sm:px-6 py-3.5 text-slate-700 border-b border-slate-200/80 ${
                            row.isNumeric ? 'font-mono tabular-nums font-medium' : ''
                          }`}
                        >
                          {row.value}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Customer Reviews */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
          <h2 className="font-display text-2xl font-bold text-[#0B132B] mb-4">
            Customer Reviews ({reviews.length})
          </h2>
          {reviews.length === 0 ? (
            <p className="text-sm text-slate-500">
              No reviews have been submitted for this product yet. Share your experience after purchasing.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {reviews.map((rev) => (
                <div key={rev.id} className="py-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0B132B]">{rev.authorName}</span>
                    <span className="text-[#9A6F08] font-semibold">
                      {rev.rating} / 5 ★
                    </span>
                  </div>
                  <p className="text-sm text-slate-700">{rev.comment}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(rev.createdAt).toLocaleDateString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-4"
        >
          <h3 className="text-base font-bold text-[#0B132B]">Write a Product Review</h3>
          {!user && (
            <div>
              <label
                htmlFor="review-name"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Your Name
              </label>
              <input
                id="review-name"
                type="text"
                required
                value={reviewName}
                onChange={(e) => setReviewName(e.target.value)}
                placeholder="Full name"
                className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
              />
            </div>
          )}
          <div>
            <label
              htmlFor="review-rating"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Rating
            </label>
            <select
              id="review-rating"
              value={reviewRating}
              onChange={(e) => setReviewRating(Number(e.target.value))}
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm bg-white"
            >
              <option value={5}>5 — Excellent</option>
              <option value={4}>4 — Very Good</option>
              <option value={3}>3 — Good</option>
              <option value={2}>2 — Fair</option>
              <option value={1}>1 — Poor</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="review-comment"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Review
            </label>
            <textarea
              id="review-comment"
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share details on quality, finish, or fit..."
              className="w-full px-3 py-2 border border-slate-300 rounded-md text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={submittingReview}
            className="w-full py-2.5 bg-[#0B132B] hover:bg-[#162244] text-white text-xs font-semibold rounded-md"
          >
            {submittingReview ? 'Submitting...' : 'Submit Review'}
          </button>
        </form>
      </section>

      {/* Ask a Question About This Product */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
        <div className="max-w-2xl space-y-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#0B132B] flex items-center gap-2">
              <MessageSquare className="w-5 h-5 text-[#9A6F08]" />
              <span>Ask About This Product</span>
            </h2>
            <p className="text-xs text-slate-600">
              Need sizing, compatibility, or delivery details for {product.name}? Send an inquiry directly to our store team.
            </p>
          </div>
          <form onSubmit={handleQuestionSubmit} className="space-y-3">
            {!user && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ask-name" className="sr-only">
                    Your Name
                  </label>
                  <input
                    id="ask-name"
                    type="text"
                    required
                    value={askName}
                    onChange={(e) => setAskName(e.target.value)}
                    placeholder="Your Name *"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="ask-email" className="sr-only">
                    Your Email
                  </label>
                  <input
                    id="ask-email"
                    type="email"
                    required
                    value={askEmail}
                    onChange={(e) => setAskEmail(e.target.value)}
                    placeholder="Your Email *"
                    className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
                  />
                </div>
              </div>
            )}
            <div>
              <label htmlFor="ask-message" className="sr-only">
                Your Question About {product.name}
              </label>
              <textarea
                id="ask-message"
                required
                rows={3}
                value={askMessage}
                onChange={(e) => setAskMessage(e.target.value)}
                placeholder={`Ask a question about ${product.name}...`}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-md text-sm"
              />
            </div>
            {askFeedback && (
              <p
                className={`text-xs inline-flex items-center gap-1.5 ${
                  askStatus === 'sent' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {askStatus === 'sent' && <CheckCircle2 className="w-4 h-4" />}
                <span>{askFeedback}</span>
              </p>
            )}
            <div>
              <button
                type="submit"
                disabled={askStatus === 'sending'}
                className="px-5 py-2.5 bg-[#0B132B] hover:bg-[#162244] text-white text-xs font-semibold rounded-md"
              >
                {askStatus === 'sending' ? 'Sending...' : 'Send Question'}
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section>
          <h2 className="font-display text-2xl font-bold text-[#0B132B] mb-6">
            Related Products
          </h2>
          <ProductCarousel
            products={related}
            ariaLabel="Related Products"
            desktopColumns={4}
            resetKey={product.id}
          />
        </section>
      )}
    </div>
  );
};
