import type {
  Category,
  Product,
  ProductSellerInfo,
  ProductSpecification,
} from '../types/store';

export type ScreenshotRole =
  | 'product_photo'
  | 'showcase_photo'
  | 'spec_table'
  | 'seller_info';

export interface NormalizedCropBox {
  ymin: number;
  xmin: number;
  ymax: number;
  xmax: number;
}

export interface ExtractedScreenshotAsset {
  index: number;
  url: string;
  originalUrl: string;
  role: ScreenshotRole;
  cropApplied: boolean;
  label: string;
}

export interface RawExtractedProduct {
  name?: string;
  brand?: string;
  model?: string;
  sku?: string;
  suggestedCategorySlug?: string;
  shortDescription?: string;
  description?: string;
  price?: number | null;
  originalPrice?: number | null;
  colors?: string[];
  specifications?: Array<{ label?: string; value?: string }>;
  sellerInfo?: {
    sellerId?: string;
    name?: string;
    storeName?: string;
    level?: string;
    deliveryScore?: string;
    itemScore?: string;
    serviceScore?: string;
  } | null;
  imageClassifications?: Array<{
    index: number;
    role?: ScreenshotRole;
    label?: string;
    cropBox?: NormalizedCropBox | null;
  }>;
  analysisNotes?: string;
}

export interface ExtractedProductDraft {
  name: string;
  brand: string;
  model: string;
  sku: string;
  categoryId: string;
  shortDescription: string;
  description: string;
  price?: number;
  originalPrice: number | null;
  stock: number;
  colors: string[];
  specifications: ProductSpecification[];
  sellerInfo: ProductSellerInfo | null;
  images: string[];
  showcaseImages: string[];
  assets: ExtractedScreenshotAsset[];
  analysisNotes: string;
}

export function shouldApplyCropBox(
  box: NormalizedCropBox | null | undefined
): box is NormalizedCropBox {
  if (!box) return false;
  const { ymin, xmin, ymax, xmax } = box;
  if (
    !Number.isFinite(ymin) ||
    !Number.isFinite(xmin) ||
    !Number.isFinite(ymax) ||
    !Number.isFinite(xmax)
  ) {
    return false;
  }
  if (xmin < 0 || ymin < 0 || xmax > 1000 || ymax > 1000) {
    return false;
  }
  const width = xmax - xmin;
  const height = ymax - ymin;
  if (width < 200 || height < 200) {
    return false;
  }
  // Only crop when the photo occupies meaningfully less than the full screenshot
  const area = width * height;
  if (area >= 880_000) {
    return false;
  }
  return true;
}

export function matchCategoryFromList(
  categories: Category[],
  suggestedSlug?: string,
  overrideCategoryId?: string
): string {
  if (overrideCategoryId) {
    const exact = categories.find((c) => c.id === overrideCategoryId);
    if (exact) return exact.id;
  }
  if (suggestedSlug) {
    const clean = suggestedSlug.trim().toLowerCase();
    const bySlug = categories.find((c) => c.slug.toLowerCase() === clean);
    if (bySlug) return bySlug.id;
    const byPartial = categories.find(
      (c) =>
        c.slug.toLowerCase().includes(clean) ||
        clean.includes(c.slug.toLowerCase()) ||
        c.name.toLowerCase().includes(clean)
    );
    if (byPartial) return byPartial.id;
  }
  return categories[0]?.id || '';
}

export function normalizeExtractedDraft(
  raw: RawExtractedProduct,
  assets: ExtractedScreenshotAsset[],
  categories: Category[],
  overrides?: {
    categoryId?: string;
    price?: number;
    stock?: number;
  }
): ExtractedProductDraft {
  const categoryId = matchCategoryFromList(
    categories,
    raw.suggestedCategorySlug,
    overrides?.categoryId
  );

  const rawPrice =
    typeof overrides?.price === 'number' && overrides.price > 0
      ? overrides.price
      : typeof raw.price === 'number' && Number.isFinite(raw.price) && raw.price > 0
        ? Math.round(raw.price)
        : undefined;

  const rawOriginalPrice =
    typeof raw.originalPrice === 'number' &&
    Number.isFinite(raw.originalPrice) &&
    rawPrice !== undefined &&
    raw.originalPrice > rawPrice
      ? Math.round(raw.originalPrice)
      : null;

  const stock =
    typeof overrides?.stock === 'number' && Number.isInteger(overrides.stock) && overrides.stock >= 0
      ? overrides.stock
      : 10;

  // Deduplicate specifications preserving order
  const seenLabels = new Set<string>();
  const specifications: ProductSpecification[] = [];
  for (const item of raw.specifications ?? []) {
    const label = String(item?.label ?? '').trim();
    const value = String(item?.value ?? '').trim();
    if (!label || !value) continue;
    const key = label.toLowerCase();
    if (seenLabels.has(key)) continue;
    seenLabels.add(key);
    specifications.push({
      id: `sp-imp-${specifications.length + 1}`,
      label,
      value,
    });
  }

  let sellerInfo: ProductSellerInfo | null = null;
  if (raw.sellerInfo && typeof raw.sellerInfo === 'object') {
    const candidate: ProductSellerInfo = {
      sellerId: String(raw.sellerInfo.sellerId ?? '').trim(),
      name: String(raw.sellerInfo.name ?? '').trim(),
      storeName: String(raw.sellerInfo.storeName ?? '').trim(),
      level: String(raw.sellerInfo.level ?? '').trim(),
      deliveryScore: String(raw.sellerInfo.deliveryScore ?? '').trim(),
      itemScore: String(raw.sellerInfo.itemScore ?? '').trim(),
      serviceScore: String(raw.sellerInfo.serviceScore ?? '').trim(),
    };
    if (Object.values(candidate).some((v) => v.length > 0)) {
      sellerInfo = candidate;
    }
  }

  const productPhotos = assets
    .filter((a) => a.role === 'product_photo')
    .map((a) => a.url);
  const showcasePhotos = assets
    .filter((a) => a.role === 'showcase_photo')
    .map((a) => a.url);

  const images =
    productPhotos.length > 0
      ? productPhotos
      : showcasePhotos.length > 0
        ? showcasePhotos
        : assets.map((a) => a.url);

  const showcaseImages = Array.from(
    new Set(
      productPhotos.length > 0 || showcasePhotos.length > 0
        ? [...productPhotos, ...showcasePhotos]
        : assets.map((a) => a.url)
    )
  );

  const brand = String(raw.brand ?? '').trim();
  const model = String(raw.model ?? '').trim();
  const cleanName = String(raw.name ?? '').trim() || 'Imported Product Listing';
  const cleanSku =
    String(raw.sku ?? '').trim() ||
    `${(brand || 'PZM').replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase() || 'PZM'}-${Date.now().toString().slice(-4)}`;

  const colors = Array.isArray(raw.colors)
    ? Array.from(new Set(raw.colors.map((c) => String(c).trim()).filter(Boolean)))
    : [];

  return {
    name: cleanName,
    brand,
    model,
    sku: cleanSku,
    categoryId,
    shortDescription: String(raw.shortDescription ?? '').trim(),
    description: String(raw.description ?? '').trim(),
    ...(rawPrice !== undefined ? { price: rawPrice } : {}),
    originalPrice: rawOriginalPrice,
    stock,
    colors: colors.length > 0 ? colors : ['Midnight Black'],
    specifications,
    sellerInfo,
    images,
    showcaseImages,
    assets,
    analysisNotes: String(raw.analysisNotes ?? '').trim(),
  };
}

export function buildEditableProductFromDraft(
  draft: ExtractedProductDraft,
  featuredOrder: number
): Partial<Product> {
  return {
    name: draft.name,
    brand: draft.brand,
    model: draft.model,
    sku: draft.sku,
    categoryId: draft.categoryId,
    shortDescription: draft.shortDescription,
    description: draft.description,
    price: draft.price,
    originalPrice: draft.originalPrice,
    stock: draft.stock,
    isAvailable: true,
    isFeatured: false,
    featuredOrder,
    isBestSeller: false,
    isDemoData: false,
    images: draft.images,
    showcaseImages: draft.showcaseImages,
    specifications:
      draft.specifications.length > 0
        ? draft.specifications
        : [{ id: 'spec-1', label: '', value: '' }],
    sellerInfo: draft.sellerInfo,
    colors: draft.colors,
  };
}
