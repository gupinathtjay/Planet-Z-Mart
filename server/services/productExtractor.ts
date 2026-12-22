import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type { Category } from '../../src/types/store';
import {
  normalizeExtractedDraft,
  shouldApplyCropBox,
  type ExtractedProductDraft,
  type ExtractedScreenshotAsset,
  type NormalizedCropBox,
  type RawExtractedProduct,
  type ScreenshotRole,
} from '../../src/utils/productImport';
import {
  extractHtmlPageSignals,
  isPrivateOrReservedIp,
  validatePublicProductUrl,
  type HtmlPageSignals,
} from '../../src/utils/urlImport';

const execFileAsync = promisify(execFile);

export interface UploadedScreenshotFile {
  filename: string;
  path: string;
  mimetype: string;
  originalname: string;
}

export class ExtractorHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ExtractorHttpError(
      503,
      'Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets to enable screenshot extraction.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withBackoffRetry<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = (err as Error)?.message || '';
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('high demand') ||
        msg.includes('ECONNRESET') ||
        msg.includes('ETIMEDOUT');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw lastError;
}

function formatGeminiErrorMessage(rawMessage: string): string {
  try {
    const parsed = JSON.parse(rawMessage) as {
      error?: { message?: string; status?: string };
    };
    if (parsed?.error?.message) {
      return parsed.error.message;
    }
  } catch {
    // Raw message is plain text
  }
  return rawMessage;
}

async function tryCropScreenshotPhoto(
  sourceFile: UploadedScreenshotFile,
  cropBox: NormalizedCropBox | null | undefined,
  uploadsDir: string
): Promise<{ url: string; cropApplied: boolean }> {
  const originalUrl = `/uploads/${sourceFile.filename}`;
  if (!shouldApplyCropBox(cropBox)) {
    return { url: originalUrl, cropApplied: false };
  }

  try {
    const { stdout } = await execFileAsync('identify', [
      '-format',
      '%w %h',
      sourceFile.path,
    ]);
    const [rawW, rawH] = stdout.trim().split(/\s+/).map(Number);
    if (!Number.isFinite(rawW) || !Number.isFinite(rawH) || rawW < 100 || rawH < 100) {
      return { url: originalUrl, cropApplied: false };
    }

    const left = Math.max(0, Math.floor((cropBox.xmin / 1000) * rawW));
    const top = Math.max(0, Math.floor((cropBox.ymin / 1000) * rawH));
    const right = Math.min(rawW, Math.ceil((cropBox.xmax / 1000) * rawW));
    const bottom = Math.min(rawH, Math.ceil((cropBox.ymax / 1000) * rawH));

    const cropW = right - left;
    const cropH = bottom - top;
    if (cropW < 120 || cropH < 120) {
      return { url: originalUrl, cropApplied: false };
    }

    const ext = path.extname(sourceFile.filename) || '.png';
    const croppedFilename = `pzm-crop-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
    const croppedPath = path.join(uploadsDir, croppedFilename);

    await execFileAsync('convert', [
      sourceFile.path,
      '-crop',
      `${cropW}x${cropH}+${left}+${top}`,
      '+repage',
      croppedPath,
    ]);

    const stat = await fs.stat(croppedPath);
    if (stat.size > 1024) {
      return { url: `/uploads/${croppedFilename}`, cropApplied: true };
    }
  } catch {
    // Non-fatal fallback to original screenshot if ImageMagick is unavailable or fails
  }

  return { url: originalUrl, cropApplied: false };
}

export async function extractProductFromScreenshots(params: {
  files: UploadedScreenshotFile[];
  featuresText: string;
  categories: Category[];
  uploadsDir: string;
  overrideCategoryId?: string;
  overridePrice?: number;
  overrideStock?: number;
}): Promise<ExtractedProductDraft> {
  const {
    files,
    featuresText,
    categories,
    uploadsDir,
    overrideCategoryId,
    overridePrice,
    overrideStock,
  } = params;

  if (files.length === 0 && featuresText.trim().length < 5) {
    throw new ExtractorHttpError(
      400,
      'Please upload at least one product screenshot or enter product features.'
    );
  }

  const ai = getGeminiClient();

  const imageParts = await Promise.all(
    files.map(async (file, idx) => {
      const buffer = await fs.readFile(file.path);
      return [
        {
          text: `Screenshot #${idx} (${file.originalname}):`,
        },
        {
          inlineData: {
            mimeType: file.mimetype || 'image/png',
            data: buffer.toString('base64'),
          },
        },
      ];
    })
  );

  const categoryCatalogList = categories
    .map((c) => `- slug: "${c.slug}" | name: "${c.name}"`)
    .join('\n');

  const promptText = `You are a senior e-commerce catalog merchandiser for Planet Z Mart ("Premium Picks. Elevated Living."), an online retail store in Bangladesh using BDT (৳).

Analyze ALL uploaded screenshots (${files.length} image(s) indexed 0 to ${Math.max(0, files.length - 1)}) together with the admin's feature notes below, and convert them into a complete, ready-to-publish e-commerce product listing.

Admin's Feature Notes / Raw Details:
"""
${featuresText.trim() || '(No extra text provided — extract everything visible from the screenshots.)'}
"""

Store Categories Available (pick the closest matching slug for suggestedCategorySlug):
${categoryCatalogList}

Extraction & Copywriting Rules:
1. **Product Name & Identity**: Extract exact brand, model number, SKU (generate a crisp SKU like BRAND-MODEL if none visible), and create an authentic, clear retail product title. If the user provided a specific title or wholesale name, preserve key brand/product identifiers clearly.
2. **Retail Copy**:
   - \`shortDescription\`: 1–2 crisp sentences highlighting the biggest customer benefit & build material.
   - \`description\`: Write 2–3 well-structured, persuasive paragraphs suitable for Planet Z Mart customers, weaving together all features from the screenshots and the admin's feature notes (craftsmanship, water resistance, compartments/sizing, daily utility, sizing/dimensions).
3. **Specifications**: Extract EVERY specification row visible in any spec table screenshots (and any technical details in feature notes or graphics). Translate non-English spec labels/values cleanly into natural English (for example Chinese specs like 品牌 -> Brand, 表带材质 -> Strap Material, 防水 -> Waterproof, 表壳直径 -> Dial Diameter). Keep original values accurate.
4. **Seller Info**: If any screenshot contains Seller / Supplier details (Id, Name, Store Name, Level, Delivery Score, Item Score, Service Score), extract them faithfully into \`sellerInfo\`. Otherwise leave sellerInfo fields as empty strings.
5. **Pricing**: If price is written in BDT (৳) in screenshots or notes, extract it as \`price\` (and higher original price as \`originalPrice\`). If price is in foreign currency or not present, set \`price\` to 0 unless convertible/explicitly noted by the admin.
6. **Screenshot Image Classification & Clean Cropping**: For EVERY screenshot index (0..${Math.max(0, files.length - 1)}), classify its \`role\`:
   - \`product_photo\`: Primary studio or clean lifestyle photo of the product itself (used for main card & gallery).
   - \`showcase_photo\`: Detail graphic, exploded diagram, lifestyle angle, or feature infographic useful inside the PRODUCT IMAGES showcase tab.
   - \`spec_table\`: Primarily a text specification table screenshot (should NOT be used as a product photo unless no photos exist).
   - \`seller_info\`: Primarily a seller rating/profile screenshot (should NOT be used as a product photo).
   If a product_photo or showcase_photo screenshot includes full-browser framing, toolbars, sidebars, or large white margins around the actual product photo, provide cropBox normalized 0-1000 (ymin, xmin, ymax, xmax) tightly framing the product image itself. If the image is already edge-to-edge, set cropBox to null.`;

  const responseSchema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: 'Full clean retail product name.' },
      brand: { type: Type.STRING, description: 'Extracted brand name or empty string.' },
      model: { type: Type.STRING, description: 'Model identifier or empty string.' },
      sku: { type: Type.STRING, description: 'Product SKU code.' },
      suggestedCategorySlug: {
        type: Type.STRING,
        description: 'Matching category slug from the available list.',
      },
      shortDescription: {
        type: Type.STRING,
        description: 'Concise 1-2 sentence store summary.',
      },
      description: {
        type: Type.STRING,
        description: 'Polished multi-paragraph customer-facing description.',
      },
      price: {
        type: Type.NUMBER,
        description: 'Detected BDT selling price, or 0 if unspecified.',
      },
      originalPrice: {
        type: Type.NUMBER,
        description: 'Higher compare-at BDT price if shown, else 0.',
      },
      colors: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
        description: 'Available colors or finishes.',
      },
      specifications: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
      },
      sellerInfo: {
        type: Type.OBJECT,
        properties: {
          sellerId: { type: Type.STRING },
          name: { type: Type.STRING },
          storeName: { type: Type.STRING },
          level: { type: Type.STRING },
          deliveryScore: { type: Type.STRING },
          itemScore: { type: Type.STRING },
          serviceScore: { type: Type.STRING },
        },
      },
      imageClassifications: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            index: { type: Type.INTEGER },
            role: {
              type: Type.STRING,
              description: 'One of: product_photo, showcase_photo, spec_table, seller_info',
            },
            label: { type: Type.STRING },
            cropBox: {
              type: Type.OBJECT,
              nullable: true,
              properties: {
                ymin: { type: Type.INTEGER },
                xmin: { type: Type.INTEGER },
                ymax: { type: Type.INTEGER },
                xmax: { type: Type.INTEGER },
              },
            },
          },
          required: ['index', 'role', 'label'],
        },
      },
      analysisNotes: {
        type: Type.STRING,
        description: 'Brief 1-sentence note summarizing what was extracted for the admin.',
      },
    },
    required: [
      'name',
      'suggestedCategorySlug',
      'shortDescription',
      'description',
      'specifications',
      'imageClassifications',
    ],
  };

  let rawJson: RawExtractedProduct;
  try {
    const response = await withBackoffRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [...imageParts.flat(), { text: promptText }],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );

    const text = (response.text ?? '').trim();
    if (!text) {
      throw new ExtractorHttpError(502, 'The extraction service returned an empty response.');
    }
    rawJson = JSON.parse(text) as RawExtractedProduct;
  } catch (err) {
    if (err instanceof ExtractorHttpError) throw err;
    const rawMsg = (err as Error)?.message || 'Screenshot analysis failed.';
    const cleanMsg = formatGeminiErrorMessage(rawMsg);
    if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      throw new ExtractorHttpError(
        403,
        'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.'
      );
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      throw new ExtractorHttpError(
        429,
        'Extraction quota reached temporarily. Please wait a moment and try again.'
      );
    }
    if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
      throw new ExtractorHttpError(
        503,
        `Extraction service temporarily busy: ${cleanMsg}`
      );
    }
    throw new ExtractorHttpError(502, `Could not extract product from screenshots: ${cleanMsg}`);
  }

  const classMap = new Map(
    (rawJson.imageClassifications ?? []).map((item) => [item.index, item])
  );

  const assets: ExtractedScreenshotAsset[] = await Promise.all(
    files.map(async (file, idx) => {
      const info = classMap.get(idx);
      const validRoles: ScreenshotRole[] = [
        'product_photo',
        'showcase_photo',
        'spec_table',
        'seller_info',
      ];
      const role: ScreenshotRole =
        info?.role && validRoles.includes(info.role) ? info.role : 'product_photo';

      const originalUrl = `/uploads/${file.filename}`;
      const shouldCrop = role === 'product_photo' || role === 'showcase_photo';
      const cropResult = shouldCrop
        ? await tryCropScreenshotPhoto(file, info?.cropBox, uploadsDir)
        : { url: originalUrl, cropApplied: false };

      return {
        index: idx,
        url: cropResult.url,
        originalUrl,
        role,
        cropApplied: cropResult.cropApplied,
        label: String(info?.label || `Screenshot ${idx + 1}`).trim(),
      };
    })
  );

  return normalizeExtractedDraft(rawJson, assets, categories, {
    categoryId: overrideCategoryId,
    price: overridePrice,
    stock: overrideStock,
  });
}

async function assertPublicDnsHost(hostname: string): Promise<void> {
  const bare = hostname.replace(/^\[|\]$/g, '');
  if (isPrivateOrReservedIp(bare)) {
    throw new ExtractorHttpError(400, 'Private or reserved IP addresses are not permitted.');
  }
  try {
    const records = await dns.lookup(bare, { all: true });
    if (!records.length || records.some((r) => isPrivateOrReservedIp(r.address))) {
      throw new ExtractorHttpError(
        400,
        'Resolved host points to a private or non-routable network address.'
      );
    }
  } catch (err) {
    if (err instanceof ExtractorHttpError) throw err;
    throw new ExtractorHttpError(422, `Could not resolve website hostname (${bare}).`);
  }
}

async function fetchSafeHtmlDocument(
  initialUrl: URL,
  maxRedirects = 3
): Promise<{ html: string; finalUrl: string } | null> {
  let currentUrl = initialUrl;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    await assertPublicDnsHost(currentUrl.hostname);

    let res: globalThis.Response;
    try {
      res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(10_000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
        },
      });
    } catch {
      return null;
    }

    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.get('location');
      if (!loc) return null;
      const nextValidated = validatePublicProductUrl(
        new URL(loc, currentUrl.toString()).toString()
      );
      if (!nextValidated.valid) {
        throw new ExtractorHttpError(400, 'Redirect points to a disallowed address.');
      }
      currentUrl = nextValidated.url;
      continue;
    }

    if (!res.ok) {
      return null;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml+xml')) {
      return null;
    }

    const buf = await res.arrayBuffer();
    const limited = Buffer.from(buf.slice(0, 2 * 1024 * 1024)).toString('utf-8');
    return { html: limited, finalUrl: currentUrl.toString() };
  }

  return null;
}

async function downloadRemoteImageToUploads(
  imageUrl: string,
  uploadsDir: string,
  maxRedirects = 3
): Promise<string | null> {
  const checked = validatePublicProductUrl(imageUrl);
  if (!checked.valid) return null;

  let currentUrl = checked.url;
  try {
    for (let hop = 0; hop <= maxRedirects; hop++) {
      await assertPublicDnsHost(currentUrl.hostname);
      const res = await fetch(currentUrl.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(8_000),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
          Accept: 'image/webp,image/png,image/jpeg,*/*;q=0.8',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) return null;
        const nextValidated = validatePublicProductUrl(
          new URL(loc, currentUrl.toString()).toString()
        );
        if (!nextValidated.valid) return null;
        currentUrl = nextValidated.url;
        continue;
      }

      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      let ext = '';
      if (ct.includes('image/jpeg') || ct.includes('image/jpg')) ext = '.jpg';
      else if (ct.includes('image/png')) ext = '.png';
      else if (ct.includes('image/webp')) ext = '.webp';
      else return null;

      const arrBuf = await res.arrayBuffer();
      if (arrBuf.byteLength < 2048 || arrBuf.byteLength > 5 * 1024 * 1024) {
        return null;
      }

      const filename = `pzm-url-${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
      await fs.writeFile(path.join(uploadsDir, filename), Buffer.from(arrBuf));
      return `/uploads/${filename}`;
    }
    return null;
  } catch {
    return null;
  }
}

export async function extractProductFromUrl(params: {
  url: string;
  featuresText?: string;
  categories: Category[];
  uploadsDir: string;
  overrideCategoryId?: string;
  overridePrice?: number;
  overrideStock?: number;
}): Promise<ExtractedProductDraft> {
  const {
    url: rawUrl,
    featuresText = '',
    categories,
    uploadsDir,
    overrideCategoryId,
    overridePrice,
    overrideStock,
  } = params;

  const validated = validatePublicProductUrl(rawUrl);
  if (!validated.valid) {
    throw new ExtractorHttpError(400, validated.error);
  }
  await assertPublicDnsHost(validated.url.hostname);

  const ai = getGeminiClient();

  const fetched = await fetchSafeHtmlDocument(validated.url);
  const signals: HtmlPageSignals | null = fetched
    ? extractHtmlPageSignals(fetched.html, fetched.finalUrl)
    : null;

  const needsUrlContext =
    !signals ||
    (signals.visibleText.length < 350 &&
      signals.jsonLdProducts.length === 0 &&
      signals.specPairs.length === 0);

  let urlContextReport = '';
  if (needsUrlContext) {
    try {
      const ctxRes = await withBackoffRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: `Inspect this product webpage and list every factual product detail visible on the page: exact product title, brand, model, SKU, price & currency, colors/variants, complete specification table/features, product image URLs, seller information, and full description. If the page cannot be read or is completely blocked, respond with exactly: UNREACHABLE_PAGE. URL: ${validated.url.toString()}`,
          config: {
            tools: [{ urlContext: {} }],
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        })
      );
      const report = (ctxRes.text ?? '').trim();
      if (report && !report.includes('UNREACHABLE_PAGE')) {
        urlContextReport = report;
      }
    } catch {
      // Non-fatal; check signals / features below
    }
  }

  if (!signals && !urlContextReport && featuresText.trim().length < 10) {
    throw new ExtractorHttpError(
      422,
      'Could not read product details from this website link (the site may block automated access or require login). Try taking screenshots of the product page and using "Import from Screenshots".'
    );
  }

  const categoryCatalogList = categories
    .map((c) => `- slug: "${c.slug}" | name: "${c.name}"`)
    .join('\n');

  const structuredPrompt = `You are a senior e-commerce catalog merchandiser for Planet Z Mart ("Premium Picks. Elevated Living."), an online retail store in Bangladesh using BDT (৳).

Convert the product webpage information below into a clean, complete Planet Z Mart product listing.

Target Product URL: ${validated.url.toString()}

Admin's Extra Feature Notes (override or supplement page data if provided):
"""
${featuresText.trim() || '(None provided)'}
"""

${
  signals
    ? `Extracted HTML Metadata & Signals:
- Page Title: ${signals.title}
- OG Title: ${signals.ogTitle}
- Meta Description: ${signals.description || signals.ogDescription}
- Site Name: ${signals.ogSiteName}
- Meta Price: ${signals.metaPrice ?? 'N/A'} ${signals.metaCurrency}
- JSON-LD Product Data: ${JSON.stringify(signals.jsonLdProducts)}
- Parsed Spec Table Pairs: ${JSON.stringify(signals.specPairs)}
- Candidate Image URLs found on page: ${JSON.stringify(signals.imageCandidates)}
- Visible Page Text Excerpt:
"""
${signals.visibleText.slice(0, 7500)}
"""`
    : '(Direct HTML fetch was blocked or unavailable.)'
}

${
  urlContextReport
    ? `URL Context Analysis Report:
"""
${urlContextReport.slice(0, 7500)}
"""`
    : ''
}

Store Categories Available (pick the closest matching slug for suggestedCategorySlug):
${categoryCatalogList}

Rules:
1. Only extract factual product attributes present in the page signals, URL context report, or Admin's notes. Never invent fake specs or seller metrics.
2. Write crisp, persuasive English retail copy for \`shortDescription\` (1-2 sentences) and \`description\` (2-3 clean paragraphs).
3. Include all extracted specification attributes (e.g. Brand, Model, Material, Dimensions, Waterproof Performance, Capacity, Colour, etc.) as clean {label, value} rows.
4. For \`selectedImageUrls\`, pick up to 8 real product image URLs (primary product image first, followed by additional angles/detail graphics) strictly from the candidate image URLs or URL Context report. Skip site logos, icons, and banners.
5. For \`price\` and \`originalPrice\`: if a BDT (৳) price is explicitly present on the page or in Admin's notes, extract it as a whole number. If price is only in another currency or unclear, set \`price\` to 0 so the admin can confirm BDT pricing manually.`;

  const urlResponseSchema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING },
      brand: { type: Type.STRING },
      model: { type: Type.STRING },
      sku: { type: Type.STRING },
      suggestedCategorySlug: { type: Type.STRING },
      shortDescription: { type: Type.STRING },
      description: { type: Type.STRING },
      price: { type: Type.NUMBER },
      originalPrice: { type: Type.NUMBER },
      colors: { type: Type.ARRAY, items: { type: Type.STRING } },
      specifications: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING },
            value: { type: Type.STRING },
          },
          required: ['label', 'value'],
        },
      },
      sellerInfo: {
        type: Type.OBJECT,
        properties: {
          sellerId: { type: Type.STRING },
          name: { type: Type.STRING },
          storeName: { type: Type.STRING },
          level: { type: Type.STRING },
          deliveryScore: { type: Type.STRING },
          itemScore: { type: Type.STRING },
          serviceScore: { type: Type.STRING },
        },
      },
      selectedImageUrls: {
        type: Type.ARRAY,
        items: { type: Type.STRING },
      },
      analysisNotes: { type: Type.STRING },
    },
    required: [
      'name',
      'suggestedCategorySlug',
      'shortDescription',
      'description',
      'specifications',
      'selectedImageUrls',
    ],
  };

  let rawJson: RawExtractedProduct & { selectedImageUrls?: string[] };
  try {
    const response = await withBackoffRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: structuredPrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: urlResponseSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      })
    );
    const text = (response.text ?? '').trim();
    if (!text) {
      throw new ExtractorHttpError(502, 'The extraction service returned an empty response.');
    }
    rawJson = JSON.parse(text) as RawExtractedProduct & { selectedImageUrls?: string[] };
  } catch (err) {
    if (err instanceof ExtractorHttpError) throw err;
    const rawMsg = (err as Error)?.message || 'Link analysis failed.';
    const cleanMsg = formatGeminiErrorMessage(rawMsg);
    if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
      throw new ExtractorHttpError(
        403,
        'Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets.'
      );
    }
    if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
      throw new ExtractorHttpError(
        429,
        'Extraction quota reached temporarily. Please wait a moment and try again.'
      );
    }
    if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
      throw new ExtractorHttpError(
        503,
        `Extraction service temporarily busy: ${cleanMsg}`
      );
    }
    throw new ExtractorHttpError(502, `Could not extract product from link: ${cleanMsg}`);
  }

  const candidateUrls = Array.from(
    new Set([
      ...(rawJson.selectedImageUrls ?? []),
      ...(signals?.imageCandidates ?? []).slice(0, 6),
    ])
  )
    .filter((u) => validatePublicProductUrl(u).valid)
    .slice(0, 8);

  const cachedAssets = await Promise.all(
    candidateUrls.map(async (remoteUrl, idx): Promise<ExtractedScreenshotAsset | null> => {
      const localUrl = await downloadRemoteImageToUploads(remoteUrl, uploadsDir);
      const resolvedUrl = localUrl || remoteUrl;
      return {
        index: idx,
        url: resolvedUrl,
        originalUrl: remoteUrl,
        role: idx < 4 ? 'product_photo' : 'showcase_photo',
        cropApplied: false,
        label: idx === 0 ? 'Primary Link Image' : `Link Image ${idx + 1}`,
      };
    })
  );

  const assets = cachedAssets.filter((a): a is ExtractedScreenshotAsset => a !== null);

  return normalizeExtractedDraft(rawJson, assets, categories, {
    categoryId: overrideCategoryId,
    price: overridePrice,
    stock: overrideStock,
  });
}
