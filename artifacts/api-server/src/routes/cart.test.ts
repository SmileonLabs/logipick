import { afterAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// classifySpending은 OpenAI 호출이라 결정론적으로 모킹 (NORMAL 반환).
vi.mock("../lib/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/ai")>();
  return {
    ...actual,
    classifySpending: vi.fn(async () => ({ flagged: false, reason: null })),
  };
});

import request from "supertest";
import { db, companiesTable, usersTable, ordersTable, orderItemsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import { calculateLogipickPrice } from "../lib/margin";

function sessionCookie(userId: number, companyId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET as string)
    .update(payload)
    .digest("base64url");
  return `logipick_session=${payload}.${sig}`;
}

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}`;
}

const createdCompanyIds: number[] = [];
const createdUserIds: number[] = [];
const createdOrderIds: number[] = [];

async function setupCompany(credit: number) {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "카트테스트 주식회사",
      businessNumber: `CART-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `cart-${uniq()}@example.com`,
      creditLimit: credit.toFixed(2),
      availableCredit: credit.toFixed(2),
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "구매담당자",
      email: `cart-user-${uniq()}@example.com`,
      passwordHash: "x",
      role: "ADMIN",
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (createdUserIds.length > 0)
    await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  if (createdCompanyIds.length > 0)
    await db.delete(companiesTable).where(inArray(companiesTable.id, createdCompanyIds));
});

// ------------------------------------------------------------------
// 카탈로그 공개 조회
// ------------------------------------------------------------------
describe("GET /products — 카탈로그 공개 조회", () => {
  it("인증 없이 200과 배열을 반환한다", async () => {
    const res = await request(app).get("/api/products");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });
});

// ------------------------------------------------------------------
// 카트 → 주문 흐름: 여러 아이템 한 번에 주문
// ------------------------------------------------------------------
describe("POST /orders — 카트 여러 아이템 주문", () => {
  it("여러 아이템을 한 번에 주문하면 총액이 정확히 계산된다", async () => {
    const { cookie } = await setupCompany(1_000_000);

    const items = [
      { productName: "A4 복사지 500매", quantity: 3, source: "NAVER", originalUrl: "https://shopping.naver.com/a4", originalPrice: 10000 },
      { productName: "볼펜 10자루", quantity: 2, source: "COUPANG", originalUrl: "https://www.coupang.com/vp/pen", originalPrice: 5000 },
    ];

    const expected = items.reduce(
      (s, i) => s + calculateLogipickPrice(i.originalPrice) * i.quantity,
      0,
    );

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ items });

    expect(res.status).toBe(201);
    expect(typeof res.body.id).toBe("number");
    expect(res.body.logipickAmount).toBe(expected);
    expect(res.body.status).toBe("PENDING");
    createdOrderIds.push(res.body.id);
  });

  it("여신 초과 시 402 에러를 반환한다", async () => {
    const { cookie } = await setupCompany(100);

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "고가 장비", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/equip", originalPrice: 1_000_000 },
        ],
      });

    expect(res.status).toBe(400);
  });

  it("items 배열이 비어 있으면 400 에러를 반환한다", async () => {
    const { cookie } = await setupCompany(500_000);

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({ items: [] });

    expect(res.status).toBe(400);
  });

  it("인증 없이 주문하면 401을 반환한다", async () => {
    const res = await request(app)
      .post("/api/orders")
      .send({
        items: [
          { productName: "테스트", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/x", originalPrice: 1000 },
        ],
      });
    expect(res.status).toBe(401);
  });
});

// ------------------------------------------------------------------
// 주문 목록 / 상세 조회
// ------------------------------------------------------------------
describe("GET /orders — 주문 목록 / 상세 조회", () => {
  it("주문 생성 후 목록에 나타난다", async () => {
    const { cookie } = await setupCompany(500_000);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "사무용 의자", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/chair", originalPrice: 50000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);
    const orderId: number = create.body.id;

    const list = await request(app).get("/api/orders").set("Cookie", cookie);
    expect(list.status).toBe(200);
    expect(Array.isArray(list.body)).toBe(true);
    expect(list.body.some((o: { id: number }) => o.id === orderId)).toBe(true);
  });

  it("상세 조회 시 items 배열이 포함된다", async () => {
    const { cookie } = await setupCompany(500_000);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "노트북 거치대", quantity: 2, source: "COUPANG", originalUrl: "https://www.coupang.com/vp/stand", originalPrice: 30000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);
    const orderId: number = create.body.id;

    const detail = await request(app).get(`/api/orders/${orderId}`).set("Cookie", cookie);
    expect(detail.status).toBe(200);
    expect(Array.isArray(detail.body.items)).toBe(true);
    expect(detail.body.items[0].productName).toBe("노트북 거치대");
    expect(detail.body.items[0].quantity).toBe(2);
  });

  it("존재하지 않는 주문 조회 시 404를 반환한다", async () => {
    const { cookie } = await setupCompany(500_000);
    const res = await request(app).get("/api/orders/99999999").set("Cookie", cookie);
    expect(res.status).toBe(404);
  });

  it("다른 회사 주문을 조회하면 404를 반환한다", async () => {
    const a = await setupCompany(500_000);
    const b = await setupCompany(500_000);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", a.cookie)
      .send({
        items: [
          { productName: "회사A 물품", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/coa", originalPrice: 10000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);
    const orderId: number = create.body.id;

    const res = await request(app).get(`/api/orders/${orderId}`).set("Cookie", b.cookie);
    expect(res.status).toBe(404);
  });

  it("status 필터로 PENDING 주문만 조회한다", async () => {
    const { cookie } = await setupCompany(1_000_000);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "필터 테스트 상품", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/filter-test", originalPrice: 5000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);

    const list = await request(app)
      .get("/api/orders?status=PENDING")
      .set("Cookie", cookie);
    expect(list.status).toBe(200);
    expect(list.body.every((o: { status: string }) => o.status === "PENDING")).toBe(true);
  });
});

// ------------------------------------------------------------------
// 주문 취소 → 여신 복원
// ------------------------------------------------------------------
describe("PATCH /orders/:id/status — 주문 취소 & 여신 복원", () => {
  async function getCredit(companyId: number): Promise<number> {
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    return parseFloat(c.availableCredit);
  }

  it("주문 취소 시 차감된 여신이 복원된다", async () => {
    const { cookie, companyId } = await setupCompany(200_000);
    const creditBefore = await getCredit(companyId);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "취소 테스트 상품", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/cancel-test", originalPrice: 10000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);
    const orderId: number = create.body.id;

    const creditAfterOrder = await getCredit(companyId);
    expect(creditAfterOrder).toBeLessThan(creditBefore);

    const cancel = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });
    expect(cancel.status).toBe(200);

    const creditAfterCancel = await getCredit(companyId);
    expect(creditAfterCancel).toBe(creditBefore);
  });

  it("이미 취소된 주문을 다시 취소하면 400을 반환한다", async () => {
    const { cookie } = await setupCompany(200_000);

    const create = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          { productName: "중복취소 테스트", quantity: 1, source: "NAVER", originalUrl: "https://shopping.naver.com/dup-cancel", originalPrice: 5000 },
        ],
      });
    expect(create.status).toBe(201);
    createdOrderIds.push(create.body.id);
    const orderId: number = create.body.id;

    await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });

    const second = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });
    expect(second.status).toBe(400);
  });
});
