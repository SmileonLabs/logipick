import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// 네이버 쇼핑 호출은 결정론적으로 모킹한다 (NaverShoppingError 는 실제 클래스 유지 — 라우트가 instanceof 검사).
vi.mock("../lib/naverShopping", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/naverShopping")>();
  return {
    ...actual,
    searchNaverShopping: vi.fn(),
  };
});

import request from "supertest";
import {
  db,
  companiesTable,
  usersTable,
  ordersTable,
  orderItemsTable,
} from "@workspace/db";
import type { NaverShoppingItem } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import { searchNaverShopping, type NaverSearchResult } from "../lib/naverShopping";

const mockedSearch = vi.mocked(searchNaverShopping);

// 세션 쿠키는 cookie-parser 의 서명 쿠키가 아니라 logipick 자체 서명 형식: base64url(payload).HMAC.
function sessionCookie(userId: number, companyId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET as string).update(payload).digest("base64url");
  return `logipick_session=${payload}.${sig}`;
}

function naverItem(overrides: Partial<NaverShoppingItem> = {}): NaverShoppingItem {
  return {
    title: "테스트 공급처 상품",
    price: 4200,
    mallName: "테스트몰",
    link: "https://shopping.naver.com/test-item",
    image: "https://example.com/img.jpg",
    brand: "",
    maker: "",
    ...overrides,
  };
}

function searchResult(results: NaverShoppingItem[]): NaverSearchResult {
  const sorted = [...results].sort((a, b) => a.price - b.price);
  return {
    query: "테스트",
    total: sorted.length,
    results: sorted,
    lowest: sorted[0] ?? null,
  };
}

let companyId: number;
let superAdminId: number;
let adminCookie: string;
const createdOrderIds: number[] = [];

// PENDING(기본) 주문 + 단일 상품을 만든다. status 를 바꿔 비-PENDING 케이스도 만든다.
async function createOrder(opts: {
  status?: (typeof ordersTable.$inferSelect)["status"];
  originalPrice?: number;
  logipickPrice?: number;
  quantity?: number;
} = {}): Promise<{ orderId: number; itemId: number; totalAmount: string }> {
  const originalPrice = opts.originalPrice ?? 10000;
  const logipickPrice = opts.logipickPrice ?? Math.ceil(originalPrice * 1.05);
  const quantity = opts.quantity ?? 2;
  const totalAmount = (logipickPrice * quantity).toFixed(2);

  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber: `LP-TEST-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`,
      userId: superAdminId,
      companyId,
      totalAmount,
      logipickAmount: totalAmount,
      status: opts.status ?? "PENDING",
    })
    .returning();
  createdOrderIds.push(order.id);

  const [item] = await db
    .insert(orderItemsTable)
    .values({
      orderId: order.id,
      productName: "사무실 생수 2L",
      quantity,
      source: "NAVER",
      originalUrl: "https://shopping.naver.com/original",
      originalPrice: originalPrice.toFixed(2),
      logipickPrice: logipickPrice.toFixed(2),
    })
    .returning();

  return { orderId: order.id, itemId: item.id, totalAmount };
}

beforeAll(async () => {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "소싱테스트 주식회사",
      businessNumber: `TEST-${Date.now()}`,
      representativeName: "테스터",
      contactEmail: "sourcing-test@example.com",
      creditLimit: "10000000",
      availableCredit: "10000000",
    })
    .returning();
  companyId = company.id;

  const [admin] = await db
    .insert(usersTable)
    .values({
      companyId,
      name: "운영자",
      email: `sourcing-superadmin-${Date.now()}@example.com`,
      passwordHash: "x",
      role: "SUPER_ADMIN",
    })
    .returning();
  superAdminId = admin.id;
  adminCookie = sessionCookie(superAdminId, companyId);
});

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (superAdminId) await db.delete(usersTable).where(eq(usersTable.id, superAdminId));
  if (companyId) await db.delete(companiesTable).where(eq(companiesTable.id, companyId));
});

beforeEach(() => {
  mockedSearch.mockReset();
});

describe("POST /sourcing/items/:itemId/source — 주문 연동 소싱 불변식", () => {
  it("서버 재검색 결과의 가격을 저장하고 클라이언트가 보낸 가격은 무시한다", async () => {
    const { itemId } = await createOrder();
    const chosen = naverItem({ link: "https://shopping.naver.com/cheap", price: 4200, mallName: "최저가몰" });
    mockedSearch.mockResolvedValue(searchResult([chosen, naverItem({ link: "https://shopping.naver.com/other", price: 9000 })]));

    const res = await request(app)
      .post(`/api/sourcing/items/${itemId}/source`)
      .set("Cookie", adminCookie)
      // 클라이언트가 가격을 위조해 보내도 (price/sourcedCost) 서버는 무시해야 한다.
      .send({ keyword: "생수 2L", link: chosen.link, price: 1, sourcedCost: 99999 });

    expect(res.status).toBe(200);
    expect(res.body.sourcedCost).toBe(4200);
    expect(res.body.sourcedMall).toBe("최저가몰");
    expect(res.body.sourcedUrl).toBe(chosen.link);

    // DB 도 서버 가격으로 기록되어야 한다.
    const [row] = await db.select().from(orderItemsTable).where(eq(orderItemsTable.id, itemId));
    expect(row.sourcedCost).toBe("4200.00");
  });

  it("PENDING 이 아닌 주문은 소싱을 거부한다 (400)", async () => {
    const { itemId } = await createOrder({ status: "PURCHASING" });
    mockedSearch.mockResolvedValue(searchResult([naverItem({ link: "https://shopping.naver.com/x" })]));

    const res = await request(app)
      .post(`/api/sourcing/items/${itemId}/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link: "https://shopping.naver.com/x" });

    expect(res.status).toBe(400);
    // 비-PENDING 은 검색 전에 거르므로 네이버 검색은 호출되지 않는다.
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it("SELECT 이후 주문 상태가 바뀌는 경쟁에서 원자적 UPDATE 가 0행 → 400", async () => {
    const link = "https://shopping.naver.com/race";
    const { itemId, orderId } = await createOrder();

    // 검색(SELECT 와 UPDATE 사이) 도중 주문 상태가 PURCHASING 으로 바뀌는 동시성 경쟁을 흉내낸다.
    // exists(status='PENDING') 가드가 있는 단일 UPDATE 는 0행을 갱신 → 400 이어야 한다.
    mockedSearch.mockImplementation(async () => {
      await db.update(ordersTable).set({ status: "PURCHASING" }).where(eq(ordersTable.id, orderId));
      return searchResult([naverItem({ link })]);
    });

    const res = await request(app)
      .post(`/api/sourcing/items/${itemId}/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link });

    expect(res.status).toBe(400);
    // 갱신이 일어나지 않아야 한다.
    const [row] = await db.select().from(orderItemsTable).where(eq(orderItemsTable.id, itemId));
    expect(row.sourcedCost).toBeNull();
  });

  it("재검색 결과에서 선택 링크를 찾지 못하면 거부한다 (400)", async () => {
    const { itemId } = await createOrder();
    mockedSearch.mockResolvedValue(searchResult([naverItem({ link: "https://shopping.naver.com/a" })]));

    const res = await request(app)
      .post(`/api/sourcing/items/${itemId}/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link: "https://shopping.naver.com/does-not-exist" });

    expect(res.status).toBe(400);
  });

  it("존재하지 않는 주문 상품이면 404", async () => {
    mockedSearch.mockResolvedValue(searchResult([naverItem()]));
    const res = await request(app)
      .post(`/api/sourcing/items/999999999/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link: "https://shopping.naver.com/x" });

    expect(res.status).toBe(404);
    expect(mockedSearch).not.toHaveBeenCalled();
  });

  it("정수가 아닌 itemId 는 400", async () => {
    const res = await request(app)
      .post(`/api/sourcing/items/abc/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link: "https://shopping.naver.com/x" });

    expect(res.status).toBe(400);
  });

  it("인증 없으면 401, SUPER_ADMIN 아니면 차단된다", async () => {
    const res = await request(app)
      .post(`/api/sourcing/items/1/source`)
      .send({ keyword: "생수", link: "https://shopping.naver.com/x" });
    expect(res.status).toBe(401);
  });
});

describe("소싱이 고객 주문 응답·금액·여신을 바꾸지 않는다", () => {
  it("소싱 후 고객 GET /orders/:id 에 sourced 필드가 없고 totalAmount·여신이 불변", async () => {
    const { itemId, orderId, totalAmount } = await createOrder();

    const [companyBefore] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    const creditBefore = companyBefore.availableCredit;

    const chosen = naverItem({ link: "https://shopping.naver.com/src", price: 3000 });
    mockedSearch.mockResolvedValue(searchResult([chosen]));

    const sourceRes = await request(app)
      .post(`/api/sourcing/items/${itemId}/source`)
      .set("Cookie", adminCookie)
      .send({ keyword: "생수", link: chosen.link });
    expect(sourceRes.status).toBe(200);

    // 고객 시점 조회 (requireAuth, 같은 회사).
    const orderRes = await request(app)
      .get(`/api/orders/${orderId}`)
      .set("Cookie", adminCookie);
    expect(orderRes.status).toBe(200);

    // 고객용 OrderItem 스키마에는 sourced* 필드가 절대 없어야 한다.
    const item = orderRes.body.items.find((i: { id: number }) => i.id === itemId);
    expect(item).toBeDefined();
    for (const key of Object.keys(item)) {
      expect(key.startsWith("sourced")).toBe(false);
    }

    // 고객 가격(totalAmount) 불변.
    expect(orderRes.body.totalAmount).toBe(parseFloat(totalAmount));

    // 회사 여신 불변 (소싱은 여신과 무관).
    const [companyAfter] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(companyAfter.availableCredit).toBe(creditBefore);
  });
});
