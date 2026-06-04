import { Router } from "express";
import { db, productsTable, categoriesTable, type ProductSource, type ProductOption, type ProductSpec } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../lib/session";
import { calculateLogipickPrice } from "../lib/margin";
import { extractProduct, detectSource, ProductExtractError } from "../lib/productExtract";
import { ExtractProductInfoBody, ImportProductDataBody } from "@workspace/api-zod";
import { searchNaverShopping } from "../lib/naverShopping";

const router = Router();

// 북마클릿/공유로 가져온 상품이 모이는 기본 카테고리 (없으면 생성).
const IMPORTED_CATEGORY = { name: "가져온 상품", slug: "imported", icon: "📦" };

async function getImportedCategoryId(): Promise<number> {
  const found = await db
    .select({ id: categoriesTable.id })
    .from(categoriesTable)
    .where(eq(categoriesTable.slug, IMPORTED_CATEGORY.slug))
    .limit(1);
  if (found[0]) return found[0].id;

  // 동시 요청 경합 대비: slug 유니크 충돌 시 무시 후 재조회.
  await db
    .insert(categoriesTable)
    .values({ ...IMPORTED_CATEGORY, sortOrder: 999 })
    .onConflictDoNothing({ target: categoriesTable.slug });

  const created = await db
    .select({ id: categoriesTable.id })
    .from(categoriesTable)
    .where(eq(categoriesTable.slug, IMPORTED_CATEGORY.slug))
    .limit(1);
  if (!created[0]) {
    throw new Error("가져온 상품 카테고리를 생성/조회하지 못했습니다");
  }
  return created[0].id;
}

// externalUrl 기준 dedup: 있으면 스크랩 정보만 갱신(관리자가 바꾼 카테고리/노출여부는 보존), 없으면 활성 상품으로 추가.
async function upsertImportedProduct(input: {
  name: string;
  originalPrice: number;
  imageUrl: string;
  images: string[];
  options: ProductOption[];
  specs: ProductSpec[];
  source: ProductSource;
  externalUrl: string;
  brand: string | null;
  description: string | null;
  rating: number;
  reviewCount: number;
}): Promise<number> {
  const categoryId = await getImportedCategoryId();
  // externalUrl 유니크 제약 기반 원자적 upsert: 신규는 활성 상품으로 추가,
  // 기존은 스크랩 필드만 갱신하고 관리자가 바꾼 categoryId/isActive 등은 건드리지 않음.
  const rows = await db
    .insert(productsTable)
    .values({
      name: input.name,
      categoryId,
      price: input.originalPrice.toString(),
      imageUrl: input.imageUrl,
      images: input.images,
      options: input.options,
      specs: input.specs,
      source: input.source,
      externalUrl: input.externalUrl,
      brand: input.brand,
      description: input.description,
      rating: input.rating.toFixed(1),
      reviewCount: input.reviewCount,
      isNew: true,
      isActive: true,
    })
    .onConflictDoUpdate({
      target: productsTable.externalUrl,
      set: {
        name: input.name,
        price: input.originalPrice.toString(),
        imageUrl: input.imageUrl,
        images: input.images,
        options: input.options,
        specs: input.specs,
        source: input.source,
        brand: input.brand,
        description: input.description,
        rating: input.rating.toFixed(1),
        reviewCount: input.reviewCount,
        updatedAt: new Date(),
      },
    })
    .returning({ id: productsTable.id });
  return rows[0].id;
}

// 스크랩 값 정규화: 길이 제한 + 범위 클램프 (외부 입력 방어).
function cleanText(raw: string | null | undefined, maxLen: number): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

function clampRating(raw: number | null | undefined): number {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.min(5, Math.max(0, raw));
}

function clampCount(raw: number | null | undefined): number {
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) return 0;
  return Math.min(99_999_999, Math.round(raw));
}

// 구매 옵션 정규화: label(1~120자) + 양수 가격만, label 중복 제거, 최대 50개 (외부 입력 방어).
function cleanOptions(raw: unknown): ProductOption[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const labelRaw = (item as { label?: unknown }).label;
    const priceRaw = (item as { price?: unknown }).price;
    if (typeof labelRaw !== "string") continue;
    const label = labelRaw.trim().slice(0, 120);
    if (!label) continue;
    const priceNum =
      typeof priceRaw === "number"
        ? priceRaw
        : typeof priceRaw === "string"
          ? parseFloat(priceRaw.replace(/[^0-9.]/g, ""))
          : NaN;
    if (!Number.isFinite(priceNum) || priceNum <= 0) continue;
    if (out.some((o) => o.label === label)) continue;
    out.push({ label, price: Math.round(priceNum) });
    if (out.length >= 50) break;
  }
  return out;
}

// 필수 표기 정보 정규화: label(1~80자) + value(1~600자) trim, label 중복 제거, 최대 60개 (외부 입력 방어).
function cleanSpecs(raw: unknown): ProductSpec[] {
  if (!Array.isArray(raw)) return [];
  const out: ProductSpec[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const labelRaw = (item as { label?: unknown }).label;
    const valueRaw = (item as { value?: unknown }).value;
    if (typeof labelRaw !== "string" || typeof valueRaw !== "string") continue;
    const label = labelRaw.replace(/\s+/g, " ").trim().slice(0, 80);
    const value = valueRaw.replace(/\s+/g, " ").trim().slice(0, 600);
    if (!label || !value || label === value) continue;
    if (out.some((s) => s.label === label)) continue;
    out.push({ label, value });
    if (out.length >= 60) break;
  }
  return out;
}

// 이미지 URL 목록 정규화: http(s)만, 중복 제거, 길이/개수 제한 (외부 입력 방어).
function cleanImages(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const u = item.trim();
    if (!/^https?:\/\//.test(u) || u.length > 2000) continue;
    if (!out.includes(u)) out.push(u);
    if (out.length >= 30) break;
  }
  return out;
}

router.post("/products/extract", requireAuth, async (req, res) => {
  const parsed = ExtractProductInfoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "URL이 필요합니다" });
    return;
  }

  const { url, optionInfo } = parsed.data;

  try {
    const product = await extractProduct(url);
    const logipickPrice = calculateLogipickPrice(product.originalPrice);

    res.json({
      id: null,
      productName: product.productName,
      originalPrice: product.originalPrice,
      logipickPrice,
      source: product.source,
      imageUrl: product.imageUrl,
      images: product.images,
      options: product.options,
      specs: [],
      optionInfo: optionInfo || null,
      brand: product.brand,
      description: product.description,
      rating: product.rating,
      reviewCount: product.reviewCount,
    });
  } catch (err) {
    if (err instanceof ProductExtractError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    req.log.error({ err }, "상품 추출 중 예기치 못한 오류");
    res.status(500).json({ error: "상품 정보를 가져오는 중 오류가 발생했습니다" });
  }
});

// 북마클릿/공유로 클라이언트가 직접 추출한 상품 데이터를 받아 검증 후 가져오기.
// 서버 fetch 없이(봇차단 회피) 호스트 허용목록·가격 검증 + 5% 마진 계산만 수행.
router.post("/products/import", requireAuth, async (req, res) => {
  const parsed = ImportProductDataBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "상품 데이터가 올바르지 않습니다" });
    return;
  }

  const { productName, originalPrice, imageUrl, images, options, specs, source, url, optionInfo, brand, description, rating, reviewCount } =
    parsed.data;

  const detected = detectSource(url);
  if (!detected) {
    res.status(400).json({ error: "쿠팡 또는 네이버 상품 URL만 지원합니다" });
    return;
  }
  if (detected !== source) {
    res.status(400).json({ error: "상품 출처가 URL과 일치하지 않습니다" });
    return;
  }

  const cleanImageList = cleanImages(images);
  const cleanOptionList = cleanOptions(options);
  const cleanSpecList = cleanSpecs(specs);
  const validPrimary =
    typeof imageUrl === "string" && /^https?:\/\//.test(imageUrl.trim()) && imageUrl.trim().length <= 2000
      ? imageUrl.trim()
      : null;
  const normalizedImageUrl = validPrimary ?? cleanImageList[0] ?? "";
  const cleanBrand = cleanText(brand, 120);
  const cleanDescription = cleanText(description, 2000);
  const cleanRating = clampRating(rating);
  const cleanReviewCount = clampCount(reviewCount);

  // 가져온 상품을 카탈로그에 적재(즉시 노출, externalUrl 기준 dedup). 관리자가 이후 조정 가능.
  const productId = await upsertImportedProduct({
    name: productName,
    originalPrice,
    imageUrl: normalizedImageUrl,
    images: cleanImageList,
    options: cleanOptionList,
    specs: cleanSpecList,
    source: detected,
    externalUrl: url,
    brand: cleanBrand,
    description: cleanDescription,
    rating: cleanRating,
    reviewCount: cleanReviewCount,
  });

  const logipickPrice = calculateLogipickPrice(originalPrice);

  res.json({
    id: productId,
    productName,
    originalPrice,
    logipickPrice,
    source: detected,
    imageUrl: normalizedImageUrl,
    images: cleanImageList,
    options: cleanOptionList,
    specs: cleanSpecList,
    optionInfo: optionInfo ?? null,
    brand: cleanBrand,
    description: cleanDescription,
    rating: cleanRating,
    reviewCount: cleanReviewCount,
  });
});

// GET /products/compare?keyword=... — 네이버 쇼핑 가격 비교 (일반 사용자, fail-open).
router.get("/products/compare", requireAuth, async (req, res) => {
  const keyword = String(req.query.keyword ?? "").trim();
  if (!keyword) {
    res.status(400).json({ error: "keyword 파라미터가 필요합니다" });
    return;
  }
  try {
    const result = await searchNaverShopping(keyword, 10);
    const items = result.results.slice(0, 5).map((r) => ({
      title: r.title,
      price: r.price,
      logipickPrice: calculateLogipickPrice(r.price),
      mallName: r.mallName,
      link: r.link,
      image: r.image,
    }));
    res.json({ keyword, available: true, items });
  } catch {
    // Fail-open: Naver 미설정/오류 시 빈 결과 반환 (503/502 미전파).
    res.json({ keyword, available: false, items: [] });
  }
});

export default router;
