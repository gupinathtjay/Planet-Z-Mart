export interface HtmlSpecPair {
  label: string;
  value: string;
}

export interface JsonLdProductSummary {
  name?: string;
  description?: string;
  brand?: string;
  sku?: string;
  images: string[];
  price?: number;
  currency?: string;
}

export interface HtmlPageSignals {
  finalUrl: string;
  title: string;
  description: string;
  ogTitle: string;
  ogDescription: string;
  ogSiteName: string;
  metaPrice: number | null;
  metaCurrency: string;
  jsonLdProducts: JsonLdProductSummary[];
  imageCandidates: string[];
  specPairs: HtmlSpecPair[];
  visibleText: string;
}

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase();
  if (!clean) return true;

  // Handle IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
  const v4MappedMatch = clean.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
  const ipv4Candidate = v4MappedMatch ? v4MappedMatch[1] : clean;

  const ipv4Parts = ipv4Candidate.split('.');
  if (ipv4Parts.length === 4 && ipv4Parts.every((p) => /^\d+$/.test(p))) {
    const octets = ipv4Parts.map(Number);
    if (octets.some((o) => o < 0 || o > 255)) return true;
    const [a, b] = octets;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast / reserved
    return false;
  }

  // IPv6 checks
  if (clean.includes(':')) {
    if (clean === '::' || clean === '::1') return true;
    if (clean.startsWith('fc') || clean.startsWith('fd')) return true; // ULA fc00::/7
    if (
      clean.startsWith('fe8') ||
      clean.startsWith('fe9') ||
      clean.startsWith('fea') ||
      clean.startsWith('feb')
    ) {
      return true; // Link-local fe80::/10
    }
    return false;
  }

  return false;
}

export function validatePublicProductUrl(
  rawUrl: string
): { valid: true; url: URL } | { valid: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter a product or website URL.' };
  }

  const withScheme =
    /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed) || trimmed.startsWith('javascript:')
      ? trimmed
      : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(withScheme);
  } catch {
    return { valid: false, error: 'Invalid URL format. Please enter a full website link.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTP and HTTPS product links are supported.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.')
  ) {
    return {
      valid: false,
      error: 'Local or internal network addresses are not permitted.',
    };
  }

  const bareHost = host.replace(/^\[|\]$/g, '');
  if (isPrivateOrReservedIp(bareHost)) {
    return {
      valid: false,
      error: 'Private or reserved IP addresses are not permitted.',
    };
  }

  return { valid: true, url: parsed };
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function resolveImageUrl(candidate: string, baseUrl: string): string | null {
  const clean = decodeHtmlEntities(candidate).trim();
  if (!clean || clean.startsWith('data:') || clean.startsWith('blob:')) return null;
  if (clean.toLowerCase().endsWith('.svg') || clean.toLowerCase().includes('.svg?')) {
    return null;
  }
  try {
    const resolved = new URL(clean, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    const lowerPath = resolved.pathname.toLowerCase();
    if (
      lowerPath.includes('favicon') ||
      lowerPath.includes('sprite') ||
      lowerPath.includes('1x1') ||
      lowerPath.includes('pixel')
    ) {
      return null;
    }
    return resolved.toString();
  } catch {
    return null;
  }
}

function parseMetaTags(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const metaRegex = /<meta\s+([^>]+)>/gi;
  let match: RegExpExecArray | null;
  while ((match = metaRegex.exec(html)) !== null) {
    const attrs = match[1];
    const keyMatch = attrs.match(/(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i);
    const contentMatch = attrs.match(/content\s*=\s*["']([^"']*)["']/i);
    if (keyMatch && contentMatch) {
      const key = keyMatch[1].trim().toLowerCase();
      const val = decodeHtmlEntities(contentMatch[1]).trim();
      if (val && !map.has(key)) {
        map.set(key, val);
      }
    }
  }
  return map;
}

function collectJsonLdProducts(node: unknown, baseUrl: string, out: JsonLdProductSummary[]): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdProducts(item, baseUrl, out);
    return;
  }

  const obj = node as Record<string, unknown>;
  if (Array.isArray(obj['@graph'])) {
    collectJsonLdProducts(obj['@graph'], baseUrl, out);
  }

  const rawType = obj['@type'];
  const types = Array.isArray(rawType) ? rawType : [rawType];
  const isProduct = types.some(
    (t) => typeof t === 'string' && t.toLowerCase().includes('product')
  );

  if (isProduct) {
    const images: string[] = [];
    const rawImg = obj.image;
    const imgArr = Array.isArray(rawImg) ? rawImg : rawImg ? [rawImg] : [];
    for (const img of imgArr) {
      const src =
        typeof img === 'string'
          ? img
          : img && typeof img === 'object' && typeof (img as Record<string, unknown>).url === 'string'
            ? ((img as Record<string, unknown>).url as string)
            : '';
      const resolved = src ? resolveImageUrl(src, baseUrl) : null;
      if (resolved) images.push(resolved);
    }

    let brandName: string | undefined;
    if (typeof obj.brand === 'string') {
      brandName = obj.brand.trim();
    } else if (obj.brand && typeof obj.brand === 'object') {
      const b = (obj.brand as Record<string, unknown>).name;
      if (typeof b === 'string') brandName = b.trim();
    }

    let price: number | undefined;
    let currency: string | undefined;
    const rawOffers = obj.offers;
    const offerObj = Array.isArray(rawOffers) ? rawOffers[0] : rawOffers;
    if (offerObj && typeof offerObj === 'object') {
      const o = offerObj as Record<string, unknown>;
      const rawP = o.price ?? o.lowPrice;
      const numP = Number(rawP);
      if (Number.isFinite(numP) && numP > 0) price = numP;
      if (typeof o.priceCurrency === 'string') currency = o.priceCurrency.trim().toUpperCase();
    }

    out.push({
      name: typeof obj.name === 'string' ? decodeHtmlEntities(obj.name).trim() : undefined,
      description:
        typeof obj.description === 'string'
          ? decodeHtmlEntities(obj.description).trim()
          : undefined,
      brand: brandName,
      sku: typeof obj.sku === 'string' ? obj.sku.trim() : undefined,
      images,
      price,
      currency,
    });
  }
}

export function extractHtmlPageSignals(html: string, finalUrl: string): HtmlPageSignals {
  const metas = parseMetaTags(html);

  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : '';

  const ogTitle = metas.get('og:title') || metas.get('twitter:title') || '';
  const ogDescription =
    metas.get('og:description') || metas.get('twitter:description') || '';
  const description = metas.get('description') || '';
  const ogSiteName = metas.get('og:site_name') || '';

  const rawPriceStr =
    metas.get('product:price:amount') ||
    metas.get('og:price:amount') ||
    metas.get('price') ||
    '';
  const parsedPrice = Number(rawPriceStr.replace(/[^0-9.]/g, ''));
  const metaPrice = Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : null;
  const metaCurrency =
    metas.get('product:price:currency') || metas.get('og:price:currency') || '';

  const jsonLdProducts: JsonLdProductSummary[] = [];
  const ldRegex = /<script[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let ldMatch: RegExpExecArray | null;
  while ((ldMatch = ldRegex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(ldMatch[1].trim());
      collectJsonLdProducts(parsed, finalUrl, jsonLdProducts);
    } catch {
      // Ignore malformed JSON-LD blocks
    }
  }

  const imageSet = new Set<string>();
  for (const prod of jsonLdProducts) {
    for (const img of prod.images) imageSet.add(img);
  }
  for (const metaKey of ['og:image', 'og:image:secure_url', 'twitter:image']) {
    const val = metas.get(metaKey);
    const resolved = val ? resolveImageUrl(val, finalUrl) : null;
    if (resolved) imageSet.add(resolved);
  }

  const imgRegex = /<img\s+([^>]+)>/gi;
  let imgMatch: RegExpExecArray | null;
  while ((imgMatch = imgRegex.exec(html)) !== null && imageSet.size < 25) {
    const attrs = imgMatch[1];
    const srcMatch =
      attrs.match(/(?:data-src|data-original|data-lazy-src|src)\s*=\s*["']([^"']+)["']/i);
    if (!srcMatch) continue;
    const altMatch = attrs.match(/alt\s*=\s*["']([^"']*)["']/i);
    const altLower = (altMatch?.[1] || '').toLowerCase();
    if (altLower.includes('logo') || altLower.includes('icon')) continue;
    const resolved = resolveImageUrl(srcMatch[1], finalUrl);
    if (resolved) imageSet.add(resolved);
  }

  // Extract specification pairs from <table> rows and <dl> definitions
  const specPairs: HtmlSpecPair[] = [];
  const seenSpecLabels = new Set<string>();

  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;
  while ((trMatch = trRegex.exec(html)) !== null && specPairs.length < 40) {
    const cells: string[] = [];
    const cellRegex = /<(?:th|td)[^>]*>([\s\S]*?)<\/(?:th|td)>/gi;
    let cMatch: RegExpExecArray | null;
    while ((cMatch = cellRegex.exec(trMatch[1])) !== null) {
      cells.push(stripTags(cMatch[1]));
    }
    if (cells.length === 2 && cells[0] && cells[1] && cells[0].length <= 60 && cells[1].length <= 240) {
      const key = cells[0].toLowerCase();
      if (!seenSpecLabels.has(key)) {
        seenSpecLabels.add(key);
        specPairs.push({ label: cells[0].replace(/:$/, ''), value: cells[1] });
      }
    }
  }

  const dlPairRegex = /<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/gi;
  let dlMatch: RegExpExecArray | null;
  while ((dlMatch = dlPairRegex.exec(html)) !== null && specPairs.length < 40) {
    const label = stripTags(dlMatch[1]).replace(/:$/, '');
    const value = stripTags(dlMatch[2]);
    if (label && value && label.length <= 60 && value.length <= 240) {
      const key = label.toLowerCase();
      if (!seenSpecLabels.has(key)) {
        seenSpecLabels.add(key);
        specPairs.push({ label, value });
      }
    }
  }

  const withoutScripts = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ');
  const visibleText = stripTags(withoutScripts).slice(0, 12000);

  return {
    finalUrl,
    title,
    description,
    ogTitle,
    ogDescription,
    ogSiteName,
    metaPrice,
    metaCurrency,
    jsonLdProducts,
    imageCandidates: Array.from(imageSet),
    specPairs,
    visibleText,
  };
}
