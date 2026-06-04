import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// recommendAlternatives 모킹: AI fail-open 시뮬레이션.
// vi.mock은 호이스팅되므로 import보다 먼저 실행됨.
vi.mock("../lib/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/ai")>();
  return {
    ...actual,
    recommendAlternatives: vi.fn(async () => []),
  };
});

import request from "supertest";
import { db, categoriesTable, productsTable } from "@workspace/db";
import { inArray } from "drizzle-orm";
import app from "../app";
import { recommendAlternatives } from "../lib/ai";
import { calculateLogipickPrice } from "../lib/margin";

const mockRecommendAlternatives = vi.mocked(recommendAlternatives);

const createdCategoryIds: number[] = [];
const createdProductIds: number[] = [];

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}`;
}

async function seedCategory(): Promise<number> {
  const [cat] = await db
    .insert(categoriesTable)
    .values({ name: `테스트카테고리-${uniq()}`, slug: `test-cat-${uniq()}` })
    .returning();
  createdCategoryIds.push(cat.id);
  return cat.id;
}

async function seedProduct(opts: {
  categoryId: number;
  price: number;
  reviewCount?: number;
  isActive?: boolean;
}): Promise<{ id: number; logipickPrice: number }> {
  const [p] = await db
    .insert(productsTable)
    .values({
      name: `테스트상품-${uniq()}`,
      categoryId: opts.categoryId,
      price: opts.price.toFixed(2),
      imageUrl: "https://example.com/img.jpg",
      source: "NAVER",
      externalUrl: `https://shopping.naver.com/test-${uniq()}`,
      reviewCount: opts.reviewCount ?? 0,
      isActive: opts.isActive ?? true,
    })
    .returning();
  createdProductIds.push(p.id);
  return { id: p.id, logipickPrice: calculateLogipickPrice(opts.price) };
}

// 각 테스트마다 mock 큐를 초기화해 이전 테스트의 mockResolvedValueOnce 잔재가 새어나가지 않게 한다.
beforeEach(() => {
  vi.clearAllMocks();
  // 기본값: 빈 배열 (fail-open)
  mockRecommendAlternatives.mockResolvedValue([]);
});

afterAll(async () => {
  if (createdProductIds.length > 0) {
    await db.delete(productsTable).where(inArray(productsTable.id, createdProductIds));
  }
  if (createdCategoryIds.length > 0) {
    await db.delete(categoriesTable).where(inArray(categoriesTable.id, createdCategoryIds));
  }
});

// ─────────────────────────────────────────────
// GET /products/:id/alternatives
// ─────────────────────────────────────────────

describe("GET /products/:id/alternatives — 존재하지 않는 상품", () => {
  it("없는 ID → 404", async () => {
    const res = await request(app).get("/api/products/999999999/alternatives");
    expect(res.status).toBe(404);
    // AI는 호출되지 않음
    expect(mockRecommendAlternatives).not.toHaveBeenCalled();
  });

  it("정수가 아닌 ID → 404", async () => {
    const res = await request(app).get("/api/products/abc/alternatives");
    expect(res.status).toBe(404);
    expect(mockRecommendAlternatives).not.toHaveBeenCalled();
  });
});

describe("GET /products/:id/alternatives — 동일 분류 후보 없음", () => {
  it("같은 분류 상품이 자기 자신뿐이면 alternatives=[], aiPowered=false 반환", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.alternatives).toEqual([]);
    expect(res.body.aiPowered).toBe(false);
    // 후보가 0건이므로 recommendAlternatives 는 호출조차 되지 않음.
    expect(mockRecommendAlternatives).not.toHaveBeenCalled();
  });
});

describe("GET /products/:id/alternatives — AI가 추천 반환 (aiPowered=true)", () => {
  it("AI picks → alternatives, aiPowered=true, priceDiff/cheaper/priceDiffRate 정확히 계산", async () => {
    const catId = await seedCategory();
    // target: 10,000원 → logipickPrice = ceil(10000*1.05) = 10500
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    // 더 저렴한 후보: 8,000원 → logipickPrice = ceil(8000*1.05) = 8400
    const cheaper = await seedProduct({ categoryId: catId, price: 8_000 });
    // 더 비싼 후보: 12,000원 → logipickPrice = ceil(12000*1.05) = 12600
    const expensive = await seedProduct({ categoryId: catId, price: 12_000 });

    mockRecommendAlternatives.mockResolvedValue([
      { id: cheaper.id, reason: "저렴한 유사 상품" },
      { id: expensive.id, reason: "동일 기능 고사양" },
    ]);

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(true);
    expect(res.body.alternatives).toHaveLength(2);

    const [altCheaper, altExpensive] = res.body.alternatives;

    const targetLP = target.logipickPrice;     // 10500
    const cheaperLP = cheaper.logipickPrice;   // 8400
    const expensiveLP = expensive.logipickPrice; // 12600

    // 저렴한 후보 검증
    expect(altCheaper.product.id).toBe(cheaper.id);
    expect(altCheaper.cheaper).toBe(true);
    expect(altCheaper.priceDiff).toBe(Math.round(targetLP - cheaperLP));       // 2100
    expect(altCheaper.priceDiffRate).toBe(Math.round(((targetLP - cheaperLP) / targetLP) * 1000) / 10); // 20
    expect(altCheaper.reason).toBe("저렴한 유사 상품");

    // 비싼 후보 검증 (priceDiff 음수)
    expect(altExpensive.product.id).toBe(expensive.id);
    expect(altExpensive.cheaper).toBe(false);
    expect(altExpensive.priceDiff).toBe(Math.round(targetLP - expensiveLP));   // -2100
    expect(altExpensive.priceDiffRate).toBe(Math.round(((targetLP - expensiveLP) / targetLP) * 1000) / 10); // -20
    expect(altExpensive.reason).toBe("동일 기능 고사양");
  });
});

describe("GET /products/:id/alternatives — AI fail-open (빈 배열) → 결정론적 폴백", () => {
  it("AI가 [] 반환 → 저렴한 후보를 가격 오름차순으로 최대 3개 반환, aiPowered=false", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    // 저렴한 후보 3개 (DB 삽입은 고가→저가 역순, 정렬이 실제 적용되는지 확인)
    const p3 = await seedProduct({ categoryId: catId, price: 7_000 });
    const p2 = await seedProduct({ categoryId: catId, price: 6_000 });
    const p1 = await seedProduct({ categoryId: catId, price: 5_000 });

    // mockRecommendAlternatives 기본값이 [] 이므로 별도 설정 불필요.

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(false);

    const alts = res.body.alternatives as Array<{
      product: { id: number };
      cheaper: boolean;
      priceDiff: number;
      priceDiffRate: number;
      reason: string;
    }>;

    // 저렴한 후보가 3개이므로 가격 오름차순(5000→6000→7000) 순서
    expect(alts.map((a) => a.product.id)).toEqual([p1.id, p2.id, p3.id]);

    // 모든 폴백 후보는 target보다 저렴 → cheaper=true, priceDiff/priceDiffRate 양수
    for (const alt of alts) {
      expect(alt.cheaper).toBe(true);
      expect(alt.priceDiff).toBeGreaterThan(0);
      expect(alt.priceDiffRate).toBeGreaterThan(0);
      // 저렴한 후보 사유 문구 포함
      expect(alt.reason).toMatch(/저렴|대체/);
    }
  });

  it("더 저렴한 후보가 없으면 가격 오름차순 상위 3개 반환, aiPowered=false", async () => {
    const catId = await seedCategory();
    // target이 제일 저렴
    const target = await seedProduct({ categoryId: catId, price: 5_000 });
    const p1 = await seedProduct({ categoryId: catId, price: 6_000 });
    const p2 = await seedProduct({ categoryId: catId, price: 7_000 });
    const p3 = await seedProduct({ categoryId: catId, price: 8_000 });
    // 4번째(9,000원)는 3개 제한으로 잘려야 함
    await seedProduct({ categoryId: catId, price: 9_000 });

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(false);

    const alts = res.body.alternatives as Array<{
      product: { id: number };
      cheaper: boolean;
      reason: string;
    }>;

    // 최대 3개, 가격 오름차순
    expect(alts).toHaveLength(3);
    expect(alts.map((a) => a.product.id)).toEqual([p1.id, p2.id, p3.id]);

    // cheaper=false (target이 가장 싸므로), 기본 사유 문구
    for (const alt of alts) {
      expect(alt.cheaper).toBe(false);
      expect(alt.reason).toMatch(/대체/);
    }
  });

  it("폴백 결과는 최대 3개로 제한 (후보가 5개 이상이어도)", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    // 저렴한 후보 5개
    for (let i = 1; i <= 5; i++) {
      await seedProduct({ categoryId: catId, price: i * 1_000 });
    }

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(false);
    expect(res.body.alternatives).toHaveLength(3);
  });
});

describe("GET /products/:id/alternatives — 읽기 전용 확인", () => {
  it("대체 상품 조회는 주문·여신에 영향 없음 (응답에 credit/order 관련 필드 없음)", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    await seedProduct({ categoryId: catId, price: 8_000 });

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    // 응답 최상위에 주문/여신 관련 키가 없음
    expect(res.body).not.toHaveProperty("orderId");
    expect(res.body).not.toHaveProperty("creditUsed");
    expect(res.body).not.toHaveProperty("availableCredit");
    // 예상 응답 구조만 존재
    expect(res.body).toHaveProperty("alternatives");
    expect(res.body).toHaveProperty("aiPowered");
  });
});

// ─────────────────────────────────────────────
// 경계 케이스: 후보 필터 회귀 방지
// ─────────────────────────────────────────────

describe("GET /products/:id/alternatives — isActive=false 상품 제외", () => {
  it("비활성 상품은 AI 후보 인자에 포함되지 않음", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    // 비활성 상품: 같은 분류지만 isActive=false
    const inactive = await seedProduct({ categoryId: catId, price: 8_000, isActive: false });
    // 활성 상품: AI가 추천
    const active = await seedProduct({ categoryId: catId, price: 9_000 });

    mockRecommendAlternatives.mockResolvedValue([{ id: active.id, reason: "유사 상품" }]);

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(true);

    // AI에 전달된 candidates에 비활성 상품이 없어야 함
    const [_targetArg, candidatesArg] = mockRecommendAlternatives.mock.calls[0];
    const candidateIds = candidatesArg.map((c: { id: number }) => c.id);
    expect(candidateIds).not.toContain(inactive.id);
    expect(candidateIds).toContain(active.id);

    // 응답에도 비활성 상품이 없어야 함
    const altIds = res.body.alternatives.map((a: { product: { id: number } }) => a.product.id);
    expect(altIds).not.toContain(inactive.id);
  });

  it("비활성 상품은 폴백(AI fail-open) 결과에도 포함되지 않음", async () => {
    const catId = await seedCategory();
    const target = await seedProduct({ categoryId: catId, price: 10_000 });
    // 비활성 후보만 있음
    await seedProduct({ categoryId: catId, price: 5_000, isActive: false });
    await seedProduct({ categoryId: catId, price: 6_000, isActive: false });

    // AI는 [] 반환(기본값)
    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(false);
    // 활성 후보가 0개 → alternatives 빈 배열
    expect(res.body.alternatives).toEqual([]);
    // 후보가 없으므로 AI 자체가 호출되지 않음
    expect(mockRecommendAlternatives).not.toHaveBeenCalled();
  });
});

describe("GET /products/:id/alternatives — 다른 분류 상품 제외", () => {
  it("다른 categoryId 상품은 AI 후보 인자에 포함되지 않음", async () => {
    const catA = await seedCategory();
    const catB = await seedCategory();
    const target = await seedProduct({ categoryId: catA, price: 10_000 });
    // 같은 분류
    const sameCategory = await seedProduct({ categoryId: catA, price: 8_000 });
    // 다른 분류
    const otherCategory = await seedProduct({ categoryId: catB, price: 7_000 });

    mockRecommendAlternatives.mockResolvedValue([{ id: sameCategory.id, reason: "유사 상품" }]);

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(true);

    // AI에 전달된 candidates에 다른 분류 상품이 없어야 함
    const [_targetArg, candidatesArg] = mockRecommendAlternatives.mock.calls[0];
    const candidateIds = candidatesArg.map((c: { id: number }) => c.id);
    expect(candidateIds).not.toContain(otherCategory.id);
    expect(candidateIds).toContain(sameCategory.id);

    // 응답에도 다른 분류 상품이 없어야 함
    const altIds = res.body.alternatives.map((a: { product: { id: number } }) => a.product.id);
    expect(altIds).not.toContain(otherCategory.id);
  });

  it("다른 분류 상품은 폴백(AI fail-open) 결과에도 포함되지 않음", async () => {
    const catA = await seedCategory();
    const catB = await seedCategory();
    const target = await seedProduct({ categoryId: catA, price: 10_000 });
    // 같은 분류 후보 1개
    const sameCategory = await seedProduct({ categoryId: catA, price: 8_000 });
    // 다른 분류 후보 — 폴백에서도 나오면 안 됨
    await seedProduct({ categoryId: catB, price: 3_000 });

    // AI는 [] 반환(기본값)
    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(false);
    const altIds = res.body.alternatives.map((a: { product: { id: number } }) => a.product.id);
    // 같은 분류 상품만 포함
    expect(altIds).toContain(sameCategory.id);
    // 다른 분류 상품은 포함되지 않음
    expect(altIds).toHaveLength(1);
  });
});

describe("GET /products/:id/alternatives — priceDiff 정밀 계산 검증", () => {
  it("logipickPrice = ceil(price * 1.05), priceDiff/priceDiffRate 수식 일치", async () => {
    const catId = await seedCategory();
    // target: 9,523원 → logipickPrice = ceil(9523*1.05) = ceil(9999.15) = 10000
    const target = await seedProduct({ categoryId: catId, price: 9_523 });
    // alt: 8,000원 → logipickPrice = ceil(8000*1.05) = 8400
    const alt = await seedProduct({ categoryId: catId, price: 8_000 });

    const targetLP = calculateLogipickPrice(9_523); // 10000
    const altLP = calculateLogipickPrice(8_000);    // 8400
    const expectedPriceDiff = Math.round(targetLP - altLP);
    const expectedPriceDiffRate = Math.round(((targetLP - altLP) / targetLP) * 1000) / 10;

    mockRecommendAlternatives.mockResolvedValue([{ id: alt.id, reason: "대체 후보" }]);

    const res = await request(app).get(`/api/products/${target.id}/alternatives`);

    expect(res.status).toBe(200);
    expect(res.body.aiPowered).toBe(true);
    const [altResult] = res.body.alternatives;
    expect(altResult.priceDiff).toBe(expectedPriceDiff);
    expect(altResult.priceDiffRate).toBe(expectedPriceDiffRate);
    expect(altResult.cheaper).toBe(altLP < targetLP);
  });
});
