import { Router } from "express";
import { db, productsTable, usersTable, sourcingRecordsTable } from "@workspace/db";
import type { NaverShoppingItem } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { requireSuperAdmin } from "../lib/session";
import { CreateSourcingRecordBody } from "@workspace/api-zod";
import { searchNaverShopping, NaverShoppingError } from "../lib/naverShopping";

const router = Router();

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// 자사 카탈로그가 대비 스프레드 계산. catalogPrice = 자사 판매가(마진 포함, logipickPrice).
function computeSpread(catalogPrice: number | null, lowestPrice: number | null) {
  if (catalogPrice == null || lowestPrice == null || catalogPrice <= 0) {
    return { spread: null as number | null, spreadRate: null as number | null };
  }
  const spread = round2(catalogPrice - lowestPrice);
  const spreadRate = round2((spread / catalogPrice) * 100);
  return { spread, spreadRate };
}

// 연결 상품의 자사 판매가(마진 포함) 조회. 없으면 null.
async function loadCatalogPrice(productId: number): Promise<{ name: string; price: number } | null> {
  const [p] = await db
    .select({ name: productsTable.name, price: productsTable.price })
    .from(productsTable)
    .where(eq(productsTable.id, productId))
    .limit(1);
  if (!p) return null;
  // 자사 판매가 = 마진 포함가. products.price 는 원가이므로 5% 마진 적용가로 비교.
  return { name: p.name, price: Math.ceil(parseFloat(p.price) * 1.05) };
}

// GET /sourcing/search — 미저장 미리보기 (검색 + 최저가 + 스프레드).
router.get("/sourcing/search", requireSuperAdmin, async (req, res) => {
  const query = typeof req.query.query === "string" ? req.query.query : "";
  if (!query.trim()) {
    res.status(400).json({ error: "검색어를 입력해주세요." });
    return;
  }

  let catalogPrice: number | null = null;
  const productIdRaw = req.query.productId;
  if (typeof productIdRaw === "string" && productIdRaw.trim()) {
    const pid = parseInt(productIdRaw, 10);
    if (Number.isFinite(pid)) {
      const cat = await loadCatalogPrice(pid);
      if (!cat) {
        res.status(400).json({ error: "연결 상품을 찾을 수 없습니다." });
        return;
      }
      catalogPrice = cat.price;
    }
  }

  try {
    const result = await searchNaverShopping(query);
    const lowestPrice = result.lowest?.price ?? null;
    const { spread, spreadRate } = computeSpread(catalogPrice, lowestPrice);
    res.json({
      query: result.query,
      total: result.total,
      results: result.results,
      lowest: result.lowest,
      catalogPrice,
      spread,
      spreadRate,
    });
  } catch (e) {
    if (e instanceof NaverShoppingError) {
      res.status(e.httpStatus).json({ error: e.message });
      return;
    }
    throw e;
  }
});

function serializeRecord(
  r: typeof sourcingRecordsTable.$inferSelect,
  productName: string | null
) {
  return {
    id: r.id,
    productId: r.productId,
    productName,
    keyword: r.keyword,
    catalogPrice: r.catalogPrice != null ? parseFloat(r.catalogPrice) : null,
    lowestPrice: parseFloat(r.lowestPrice),
    lowestTitle: r.lowestTitle,
    lowestMall: r.lowestMall,
    lowestLink: r.lowestLink,
    spread: r.spread != null ? parseFloat(r.spread) : null,
    spreadRate: r.spreadRate != null ? parseFloat(r.spreadRate) : null,
    resultCount: r.resultCount,
    results: (r.results ?? []) as NaverShoppingItem[],
    createdAt: r.createdAt.toISOString(),
  };
}

// GET /sourcing/records — 최근 소싱 기록 목록.
router.get("/sourcing/records", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select({ record: sourcingRecordsTable, productName: productsTable.name })
    .from(sourcingRecordsTable)
    .leftJoin(productsTable, eq(sourcingRecordsTable.productId, productsTable.id))
    .orderBy(desc(sourcingRecordsTable.createdAt))
    .limit(100);
  res.json(rows.map((row) => serializeRecord(row.record, row.productName)));
});

// POST /sourcing/records — 서버가 재검색·계산 후 스냅샷 저장 (신뢰 가능한 가격).
router.post("/sourcing/records", requireSuperAdmin, async (req, res) => {
  const parsed = CreateSourcingRecordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 소싱 데이터입니다", details: parsed.error.flatten() });
    return;
  }
  const { keyword } = parsed.data;
  if (!keyword.trim()) {
    res.status(400).json({ error: "검색어를 입력해주세요." });
    return;
  }

  let catalogPrice: number | null = null;
  let productId: number | null = null;
  let productName: string | null = null;
  if (parsed.data.productId != null) {
    const cat = await loadCatalogPrice(parsed.data.productId);
    if (!cat) {
      res.status(400).json({ error: "연결 상품을 찾을 수 없습니다." });
      return;
    }
    productId = parsed.data.productId;
    productName = cat.name;
    catalogPrice = cat.price;
  }

  let result;
  try {
    result = await searchNaverShopping(keyword);
  } catch (e) {
    if (e instanceof NaverShoppingError) {
      res.status(e.httpStatus).json({ error: e.message });
      return;
    }
    throw e;
  }

  if (!result.lowest) {
    res.status(400).json({ error: "검색 결과가 없어 저장할 수 없습니다." });
    return;
  }

  const lowestPrice = result.lowest.price;
  const { spread, spreadRate } = computeSpread(catalogPrice, lowestPrice);

  const [inserted] = await db
    .insert(sourcingRecordsTable)
    .values({
      productId,
      keyword: result.query,
      catalogPrice: catalogPrice != null ? catalogPrice.toString() : null,
      lowestPrice: lowestPrice.toString(),
      lowestTitle: result.lowest.title,
      lowestMall: result.lowest.mallName,
      lowestLink: result.lowest.link,
      spread: spread != null ? spread.toString() : null,
      spreadRate: spreadRate != null ? spreadRate.toString() : null,
      resultCount: result.results.length,
      results: result.results.slice(0, 20),
      createdByUserId: req.sessionUserId!,
    })
    .returning();

  res.status(201).json(serializeRecord(inserted, productName));
});

export default router;
