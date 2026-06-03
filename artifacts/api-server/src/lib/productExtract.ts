export type ProductSource = "COUPANG" | "NAVER";

export interface ProductOption {
  label: string;
  price: number;
}

export interface ExtractedProduct {
  productName: string;
  originalPrice: number;
  imageUrl: string | null;
  images: string[];
  options: ProductOption[];
  source: ProductSource;
  brand: string | null;
  description: string | null;
  rating: number | null;
  reviewCount: number | null;
}

export class ProductExtractError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ProductExtractError";
    this.status = status;
  }
}

function allowedHost(hostname: string): ProductSource | null {
  const h = hostname.toLowerCase();
  if (h === "coupang.com" || h.endsWith(".coupang.com")) return "COUPANG";
  if (h === "naver.com" || h.endsWith(".naver.com")) return "NAVER";
  return null;
}

// Validates protocol + host allowlist. Used both for the initial URL and for
// every redirect hop to prevent SSRF to internal/arbitrary targets.
function validateUrl(rawUrl: string): { url: URL; source: ProductSource } | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const source = allowedHost(url.hostname);
  if (!source) return null;
  return { url, source };
}

export function detectSource(rawUrl: string): ProductSource | null {
  return validateUrl(rawUrl)?.source ?? null;
}

const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept":
    "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "ko-KR,ko;q=0.9,en-US;q=0.8,en;q=0.7",
  "Accept-Encoding": "gzip, deflate, br",
  "Cache-Control": "max-age=0",
  "sec-ch-ua": '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
  "sec-ch-ua-mobile": "?0",
  "sec-ch-ua-platform": '"Windows"',
  "sec-fetch-dest": "document",
  "sec-fetch-mode": "navigate",
  "sec-fetch-site": "none",
  "sec-fetch-user": "?1",
  "upgrade-insecure-requests": "1",
};

const MAX_REDIRECTS = 4;

async function fetchHtml(startUrl: string): Promise<string> {
  let target = startUrl;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    if (!validateUrl(target)) {
      throw new ProductExtractError("허용되지 않은 주소로의 리디렉션이 감지되었습니다", 400);
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    let resp: Response;
    try {
      resp = await fetch(target, {
        headers: BROWSER_HEADERS,
        signal: controller.signal,
        redirect: "manual",
      });
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw new ProductExtractError("상품 페이지 응답 시간이 초과되었습니다", 504);
      }
      throw new ProductExtractError("상품 페이지에 접속할 수 없습니다", 502);
    } finally {
      clearTimeout(timeout);
    }

    if (resp.status >= 300 && resp.status < 400) {
      const location = resp.headers.get("location");
      if (!location) {
        throw new ProductExtractError("상품 페이지를 불러오지 못했습니다", 502);
      }
      target = new URL(location, target).toString();
      continue;
    }

    if (!resp.ok) {
      throw new ProductExtractError(
        `상품 페이지를 불러오지 못했습니다 (HTTP ${resp.status})`,
        502,
      );
    }
    return resp.text();
  }

  throw new ProductExtractError("리디렉션이 너무 많습니다", 502);
}

function decodeEntities(input: string): string {
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#34;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function parsePrice(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw) && raw > 0) return Math.round(raw);
  if (typeof raw === "string") {
    const digits = raw.replace(/[^0-9.]/g, "");
    if (!digits) return null;
    const n = Math.round(parseFloat(digits));
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  return null;
}

function getMeta(html: string, key: string): string | null {
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']*)["']`, "i"),
    new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${key}["']`, "i"),
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m && m[1]) return decodeEntities(m[1]);
  }
  return null;
}

interface JsonLdProduct {
  name?: string;
  image?: string | string[];
  offers?: unknown;
  brand?: unknown;
  description?: string;
  aggregateRating?: unknown;
}

interface JsonLdResult {
  name: string | null;
  image: string | null;
  images: string[];
  price: number | null;
  brand: string | null;
  description: string | null;
  rating: number | null;
  reviewCount: number | null;
}

function parseBrand(raw: unknown): string | null {
  if (typeof raw === "string") return decodeEntities(raw) || null;
  if (raw && typeof raw === "object") {
    const name = (raw as { name?: unknown }).name;
    if (typeof name === "string") return decodeEntities(name) || null;
  }
  return null;
}

function parseRating(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? parseFloat(raw) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.min(5, Math.max(0, n));
}

function parseCount(raw: unknown): number | null {
  const n = typeof raw === "number" ? raw : typeof raw === "string" ? parseInt(raw.replace(/[^0-9]/g, ""), 10) : NaN;
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n);
}

function findProductInJsonLd(html: string): JsonLdResult {
  const result: JsonLdResult = {
    name: null,
    image: null,
    images: [],
    price: null,
    brand: null,
    description: null,
    rating: null,
    reviewCount: null,
  };
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);

  for (const block of blocks) {
    const jsonText = block[1]?.trim();
    if (!jsonText) continue;
    let data: unknown;
    try {
      data = JSON.parse(jsonText);
    } catch {
      continue;
    }
    const candidates: unknown[] = Array.isArray(data) ? data : [data];
    for (const c of [...candidates]) {
      if (c && typeof c === "object" && Array.isArray((c as { "@graph"?: unknown[] })["@graph"])) {
        candidates.push(...((c as { "@graph": unknown[] })["@graph"]));
      }
    }

    for (const c of candidates) {
      if (!c || typeof c !== "object") continue;
      const type = (c as { "@type"?: unknown })["@type"];
      const isProduct = type === "Product" || (Array.isArray(type) && type.includes("Product"));
      if (!isProduct) continue;
      const p = c as JsonLdProduct;
      if (p.name && !result.name) result.name = decodeEntities(String(p.name));
      if (p.image) {
        const imgs = Array.isArray(p.image) ? p.image.map(String) : [String(p.image)];
        if (!result.image && imgs[0]) result.image = imgs[0];
        for (const u of imgs) {
          if (u && !result.images.includes(u)) result.images.push(u);
        }
      }
      if (!result.price) {
        const offers = Array.isArray(p.offers) ? p.offers[0] : p.offers;
        if (offers && typeof offers === "object") {
          result.price = parsePrice((offers as { price?: unknown }).price);
        }
      }
      if (!result.brand) result.brand = parseBrand(p.brand);
      if (!result.description && p.description) result.description = decodeEntities(String(p.description)) || null;
      if (p.aggregateRating && typeof p.aggregateRating === "object") {
        const ar = p.aggregateRating as { ratingValue?: unknown; reviewCount?: unknown; ratingCount?: unknown };
        if (result.rating === null) result.rating = parseRating(ar.ratingValue);
        if (result.reviewCount === null) result.reviewCount = parseCount(ar.reviewCount ?? ar.ratingCount);
      }
      if (result.name && result.price) return result;
    }
  }
  return result;
}

export async function extractProduct(url: string): Promise<ExtractedProduct> {
  const source = detectSource(url);
  if (!source) {
    throw new ProductExtractError("쿠팡 또는 네이버 상품 URL만 지원합니다", 400);
  }

  const html = await fetchHtml(url);

  const ld = findProductInJsonLd(html);

  const productName = ld.name ?? getMeta(html, "og:title");
  const imageUrl = ld.image ?? getMeta(html, "og:image");
  const originalPrice =
    ld.price ??
    parsePrice(getMeta(html, "product:price:amount")) ??
    parsePrice(getMeta(html, "og:price:amount"));

  if (!productName) {
    throw new ProductExtractError("상품명을 추출하지 못했습니다. URL을 확인해주세요", 422);
  }
  if (!originalPrice) {
    throw new ProductExtractError("상품 가격을 추출하지 못했습니다. URL을 확인해주세요", 422);
  }

  const description = ld.description ?? getMeta(html, "og:description") ?? getMeta(html, "description");

  const images: string[] = [];
  for (const u of [...ld.images, imageUrl]) {
    if (typeof u === "string" && /^https?:\/\//.test(u) && !images.includes(u)) {
      images.push(u);
    }
  }

  return {
    productName,
    originalPrice,
    imageUrl: imageUrl ?? null,
    images: images.slice(0, 30),
    // 구매 옵션은 서버 fetch(JSON-LD/OG)로 신뢰성 있게 추출 불가 → 북마크릿(클라이언트 DOM) 경로에서만 채움.
    options: [],
    source,
    brand: ld.brand,
    description: description ?? null,
    rating: ld.rating,
    reviewCount: ld.reviewCount,
  };
}
