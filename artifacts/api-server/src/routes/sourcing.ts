import { Router } from "express";
import { db, productsTable, usersTable, sourcingRecordsTable, ordersTable, orderItemsTable, companiesTable } from "@workspace/db";
import type { NaverShoppingItem } from "@workspace/db";
import { eq, desc, and, exists, ne, sql } from "drizzle-orm";
import { requireSuperAdmin } from "../lib/session";
import { CreateSourcingRecordBody, SourceOrderItemBody } from "@workspace/api-zod";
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

// ── 주문 연동 소싱 (마진 개선) ──
// PENDING 주문의 상품을 운영자가 같은 상품의 더 싼 공급처로 소싱해 실제 원가를 기록.
// 고객 가격(logipickPrice)·여신·주문 상태는 변경하지 않음 (읽기/내부 기록 전용).

function serializePendingItem(row: {
  item: typeof orderItemsTable.$inferSelect;
  orderNumber: string;
  orderCreatedAt: Date;
  companyName: string | null;
}) {
  const { item } = row;
  return {
    itemId: item.id,
    orderId: item.orderId,
    orderNumber: row.orderNumber,
    companyName: row.companyName,
    productName: item.productName,
    optionInfo: item.optionInfo,
    source: item.source,
    originalUrl: item.originalUrl,
    imageUrl: item.imageUrl,
    quantity: item.quantity,
    originalPrice: parseFloat(item.originalPrice),
    logipickPrice: parseFloat(item.logipickPrice),
    createdAt: row.orderCreatedAt.toISOString(),
    sourcedCost: item.sourcedCost != null ? parseFloat(item.sourcedCost) : null,
    sourcedUrl: item.sourcedUrl,
    sourcedTitle: item.sourcedTitle,
    sourcedMall: item.sourcedMall,
    sourcedAt: item.sourcedAt != null ? item.sourcedAt.toISOString() : null,
  };
}

// GET /sourcing/pending-items — 구매 예정(PENDING) 주문 상품 목록.
router.get("/sourcing/pending-items", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select({
      item: orderItemsTable,
      orderNumber: ordersTable.orderNumber,
      orderCreatedAt: ordersTable.createdAt,
      companyName: companiesTable.name,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .leftJoin(companiesTable, eq(ordersTable.companyId, companiesTable.id))
    .where(eq(ordersTable.status, "PENDING"))
    .orderBy(desc(ordersTable.createdAt), orderItemsTable.id);

  res.json(rows.map((r) => serializePendingItem(r)));
});

// POST /sourcing/items/:itemId/source — 운영자가 선택한 공급처를 서버가 재검색·검증해 기록.
router.post("/sourcing/items/:itemId/source", requireSuperAdmin, async (req, res) => {
  const itemId = Number(req.params.itemId);
  if (!Number.isInteger(itemId)) {
    res.status(400).json({ error: "잘못된 주문 상품 ID입니다." });
    return;
  }

  const parsed = SourceOrderItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 소싱 데이터입니다", details: parsed.error.flatten() });
    return;
  }
  const keyword = parsed.data.keyword.trim();
  const link = parsed.data.link.trim();
  if (!keyword || !link) {
    res.status(400).json({ error: "검색어와 공급처 링크가 필요합니다." });
    return;
  }

  // 주문 상품 + 주문 상태 조회 (PENDING만 소싱 가능).
  const [row] = await db
    .select({
      item: orderItemsTable,
      orderStatus: ordersTable.status,
      orderNumber: ordersTable.orderNumber,
      orderCreatedAt: ordersTable.createdAt,
      companyName: companiesTable.name,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .leftJoin(companiesTable, eq(ordersTable.companyId, companiesTable.id))
    .where(eq(orderItemsTable.id, itemId))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "주문 상품을 찾을 수 없습니다." });
    return;
  }
  if (row.orderStatus !== "PENDING") {
    res.status(400).json({ error: "구매 예정(승인대기) 상태의 주문만 소싱할 수 있습니다." });
    return;
  }

  // 서버가 키워드로 재검색 → 선택 링크를 결과에서 매칭 → 서버 가격으로 저장 (클라이언트 가격 불신).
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

  const chosen = result.results.find((r) => r.link === link);
  if (!chosen) {
    res.status(400).json({
      error: "선택한 공급처를 다시 찾을 수 없습니다. 다시 검색 후 선택해주세요.",
    });
    return;
  }

  // PENDING 가드를 단일 원자적 UPDATE로 강제 (확인-후-갱신 사이 상태 변경 경쟁 차단).
  // 주문이 PENDING일 때만 갱신 → 동시에 PURCHASING/CANCELLED로 바뀌면 0 rows.
  const [updated] = await db
    .update(orderItemsTable)
    .set({
      sourcedCost: chosen.price.toString(),
      sourcedUrl: chosen.link,
      sourcedTitle: chosen.title,
      sourcedMall: chosen.mallName || null,
      sourcedAt: new Date(),
    })
    .where(
      and(
        eq(orderItemsTable.id, itemId),
        exists(
          db
            .select({ one: ordersTable.id })
            .from(ordersTable)
            .where(and(eq(ordersTable.id, orderItemsTable.orderId), eq(ordersTable.status, "PENDING")))
        )
      )
    )
    .returning();

  if (!updated) {
    res.status(400).json({ error: "구매 예정(승인대기) 상태의 주문만 소싱할 수 있습니다." });
    return;
  }

  res.json(
    serializePendingItem({
      item: updated,
      orderNumber: row.orderNumber,
      orderCreatedAt: row.orderCreatedAt,
      companyName: row.companyName,
    })
  );
});

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

// GET /sourcing/margin-report — 소싱 결과 집계 (총 절감액·실마진율·커버리지). 취소 주문 제외.
router.get("/sourcing/margin-report", requireSuperAdmin, async (req, res) => {
  // 잘못된 필터는 조용히 무시하지 않고 명시적 400 — 오해를 부르는 전체 집계 폴백 방지.
  const companyIdRaw = req.query.companyId;
  let companyId: number | null = null;
  if (companyIdRaw !== undefined) {
    const n = Number(companyIdRaw);
    if (typeof companyIdRaw !== "string" || companyIdRaw.trim() === "" || !Number.isInteger(n) || n <= 0) {
      res.status(400).json({ error: "companyId는 양의 정수여야 합니다." });
      return;
    }
    companyId = n;
  }

  const periodRaw = req.query.period;
  let period: string | null = null;
  if (periodRaw !== undefined) {
    if (typeof periodRaw !== "string" || !/^\d{4}-(0[1-9]|1[0-2])$/.test(periodRaw)) {
      res.status(400).json({ error: "period는 YYYY-MM 형식이어야 합니다." });
      return;
    }
    period = periodRaw;
  }

  // 단가 × 수량 집계. 미소싱 라인은 원가(originalPrice)를 실제 원가로 사용.
  const qty = orderItemsTable.quantity;
  const sales = sql`${orderItemsTable.logipickPrice} * ${qty}`;
  const baseMarginExpr = sql`(${orderItemsTable.logipickPrice} - ${orderItemsTable.originalPrice}) * ${qty}`;
  const effectiveCost = sql`coalesce(${orderItemsTable.sourcedCost}, ${orderItemsTable.originalPrice})`;
  const sourcedMarginExpr = sql`(${orderItemsTable.logipickPrice} - ${effectiveCost}) * ${qty}`;
  const savingsExpr = sql`(${orderItemsTable.originalPrice} - ${orderItemsTable.sourcedCost}) * ${qty}`;
  const sourcedFilter = sql`filter (where ${orderItemsTable.sourcedCost} is not null)`;

  const summaryFilters = [ne(ordersTable.status, "CANCELLED")];
  if (companyId != null) summaryFilters.push(eq(ordersTable.companyId, companyId));
  if (period != null) summaryFilters.push(sql`to_char(${ordersTable.createdAt}, 'YYYY-MM') = ${period}`);

  const [summary] = await db
    .select({
      totalItems: sql<number>`count(*)::int`,
      sourcedItems: sql<number>`count(*) ${sourcedFilter}::int`,
      totalSales: sql<number>`coalesce(sum(${sales}), 0)::float8`,
      baseMargin: sql<number>`coalesce(sum(${baseMarginExpr}), 0)::float8`,
      sourcedMargin: sql<number>`coalesce(sum(${sourcedMarginExpr}), 0)::float8`,
      totalSavings: sql<number>`coalesce(sum(${savingsExpr}) ${sourcedFilter}, 0)::float8`,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .where(and(...summaryFilters));

  // 월별 추이 (회사 필터만 반영, 최근 12개월). 기간 필터와 무관하게 추세 제공.
  const monthFilters = [ne(ordersTable.status, "CANCELLED")];
  if (companyId != null) monthFilters.push(eq(ordersTable.companyId, companyId));
  const periodExpr = sql<string>`to_char(${ordersTable.createdAt}, 'YYYY-MM')`;

  const byMonthRows = await db
    .select({
      period: periodExpr,
      totalItems: sql<number>`count(*)::int`,
      sourcedItems: sql<number>`count(*) ${sourcedFilter}::int`,
      totalSales: sql<number>`coalesce(sum(${sales}), 0)::float8`,
      sourcedMargin: sql<number>`coalesce(sum(${sourcedMarginExpr}), 0)::float8`,
      savings: sql<number>`coalesce(sum(${savingsExpr}) ${sourcedFilter}, 0)::float8`,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .where(and(...monthFilters))
    .groupBy(periodExpr)
    .orderBy(sql`to_char(${ordersTable.createdAt}, 'YYYY-MM') desc`)
    .limit(12);

  const totalItems = summary?.totalItems ?? 0;
  const sourcedItems = summary?.sourcedItems ?? 0;
  const totalSales = round2(summary?.totalSales ?? 0);
  const baseMargin = round2(summary?.baseMargin ?? 0);
  const sourcedMargin = round2(summary?.sourcedMargin ?? 0);
  const totalSavings = round2(summary?.totalSavings ?? 0);

  res.json({
    totalItems,
    sourcedItems,
    coverageRate: totalItems > 0 ? round1((sourcedItems / totalItems) * 100) : 0,
    totalSales,
    baseMargin,
    sourcedMargin,
    totalSavings,
    baseMarginRate: totalSales > 0 ? round1((baseMargin / totalSales) * 100) : 0,
    sourcedMarginRate: totalSales > 0 ? round1((sourcedMargin / totalSales) * 100) : 0,
    byMonth: byMonthRows.map((m) => ({
      period: m.period,
      totalItems: m.totalItems,
      sourcedItems: m.sourcedItems,
      coverageRate: m.totalItems > 0 ? round1((m.sourcedItems / m.totalItems) * 100) : 0,
      totalSales: round2(m.totalSales),
      sourcedMargin: round2(m.sourcedMargin),
      savings: round2(m.savings),
    })),
  });
});

export default router;
