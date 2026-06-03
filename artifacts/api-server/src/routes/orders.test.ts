import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// 이상 지출 분류(classifySpending)는 OpenAI 호출이므로 결정론적으로 모킹한다.
// 기본은 NORMAL(미플래그). 다른 export(phraseBudgetSuggestion 등)는 원본 유지.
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

// logipick 자체 서명 세션 쿠키: base64url(payload).HMAC-SHA256(payload).
function sessionCookie(userId: number, companyId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET as string).update(payload).digest("base64url");
  return `logipick_session=${payload}.${sig}`;
}

const createdCompanyIds: number[] = [];
const createdUserIds: number[] = [];
const createdOrderIds: number[] = [];

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}`;
}

// 회사 + SUPER_ADMIN 사용자(세 엔드포인트 모두 호출 가능)를 만든다.
async function setupCompany(availableCredit: number): Promise<{
  companyId: number;
  userId: number;
  cookie: string;
}> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "여신테스트 주식회사",
      businessNumber: `CR-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `credit-${uniq()}@example.com`,
      creditLimit: availableCredit.toFixed(2),
      availableCredit: availableCredit.toFixed(2),
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "운영자",
      email: `credit-admin-${uniq()}@example.com`,
      passwordHash: "x",
      role: "SUPER_ADMIN",
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

// 이미 여신이 차감된 상태의 주문을 직접 시드한다(POST /orders 를 거치지 않음).
// status/reviewStatus 를 지정해 FLAGGED·취소 케이스를 만든다.
async function seedOrder(opts: {
  companyId: number;
  userId: number;
  logipickAmount: number;
  status?: (typeof ordersTable.$inferSelect)["status"];
  reviewStatus?: (typeof ordersTable.$inferSelect)["reviewStatus"];
}): Promise<number> {
  const amount = opts.logipickAmount.toFixed(2);
  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber: `LP-CR-${uniq()}`,
      userId: opts.userId,
      companyId: opts.companyId,
      totalAmount: amount,
      logipickAmount: amount,
      status: opts.status ?? "PENDING",
      reviewStatus: opts.reviewStatus ?? "NORMAL",
    })
    .returning();
  createdOrderIds.push(order.id);

  await db.insert(orderItemsTable).values({
    orderId: order.id,
    productName: "사무실 생수 2L",
    quantity: 1,
    source: "NAVER",
    originalUrl: "https://shopping.naver.com/original",
    originalPrice: amount,
    logipickPrice: amount,
  });

  return order.id;
}

async function getCredit(companyId: number): Promise<number> {
  const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
  return parseFloat(c.availableCredit);
}

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (createdUserIds.length > 0) await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  if (createdCompanyIds.length > 0)
    await db.delete(companiesTable).where(inArray(companiesTable.id, createdCompanyIds));
});

describe("POST /orders — 여신 차감", () => {
  it("주문 생성 시 available_credit 가 logipickAmount 만큼 정확히 차감된다", async () => {
    const { companyId, cookie } = await setupCompany(1_000_000);

    // originalPrice 10000 × 1.05 = 10500(올림), 수량 2 → 21000 차감.
    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          {
            productName: "사무실 생수 2L",
            quantity: 2,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/a",
            originalPrice: 10000,
          },
        ],
      });

    expect(res.status).toBe(201);
    createdOrderIds.push(res.body.id);
    expect(res.body.logipickAmount).toBe(21000);
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);
  });

  it("동시 주문 2건: 여신이 1건만 감당 가능하면 정확히 1건 201·1건 400, 차감은 1건분만", async () => {
    // logipick 10000×1.05=10500. 여신 10500 → 1건만 가능.
    const { companyId, cookie } = await setupCompany(10500);

    const fire = () =>
      request(app)
        .post("/api/orders")
        .set("Cookie", cookie)
        .send({
          items: [
            {
              productName: "사무실 생수 2L",
              quantity: 1,
              source: "NAVER",
              originalUrl: "https://shopping.naver.com/concurrent",
              originalPrice: 10000,
            },
          ],
        });

    const [a, b] = await Promise.all([fire(), fire()]);
    // 성공한 주문은 cleanup 대상에 등록.
    for (const r of [a, b]) {
      if (r.status === 201) createdOrderIds.push(r.body.id);
    }
    const statuses = [a.status, b.status].sort();

    // 회사행 FOR UPDATE 직렬화로 정확히 1건만 통과.
    expect(statuses).toEqual([201, 400]);
    const failed = [a, b].find((r) => r.status === 400);
    expect(failed!.body.error).toBe("여신 한도 초과");
    // 차감은 1건분(10500)만 — 이중 차감·초과 지출 없음.
    expect(await getCredit(companyId)).toBe(0);
  });

  it("여신 한도를 초과하는 주문은 400 으로 거부되고 여신은 변하지 않는다", async () => {
    const { companyId, cookie } = await setupCompany(5000);

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          {
            productName: "고가 비품",
            quantity: 1,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/expensive",
            originalPrice: 10000, // logipick 10500 > 5000
          },
        ],
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("여신 한도 초과");
    expect(await getCredit(companyId)).toBe(5000);
  });
});

describe("PATCH /orders/:id/status — 취소 시 여신 복원(중복 방지)", () => {
  it("취소하면 여신이 정확히 1회 복원된다", async () => {
    const { companyId, cookie } = await setupCompany(1_000_000);

    const createRes = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          {
            productName: "사무실 생수 2L",
            quantity: 2,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/b",
            originalPrice: 10000,
          },
        ],
      });
    expect(createRes.status).toBe(201);
    createdOrderIds.push(createRes.body.id);
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);

    const cancelRes = await request(app)
      .patch(`/api/orders/${createRes.body.id}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe("CANCELLED");
    expect(await getCredit(companyId)).toBe(1_000_000);
  });

  it("이미 CANCELLED 된 주문의 상태 변경은 400 (여신 중복 복원 없음)", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    // 차감된 상태(여신 = 1,000,000 - 21000)로 CANCELLED 주문을 시드.
    await db
      .update(companiesTable)
      .set({ availableCredit: (1_000_000 - 21000).toFixed(2) })
      .where(eq(companiesTable.id, companyId));
    const orderId = await seedOrder({ companyId, userId, logipickAmount: 21000, status: "CANCELLED" });

    const res = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "PURCHASING" });

    expect(res.status).toBe(400);
    // 복원이 일어나면 안 된다 — 여신은 그대로.
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);
  });
});

describe("POST /orders/:id/review — REJECT 여신 복원 + 동시성", () => {
  it("REJECT 하면 주문이 CANCELLED 되고 여신이 1회 복원된다", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    await db
      .update(companiesTable)
      .set({ availableCredit: (1_000_000 - 21000).toFixed(2) })
      .where(eq(companiesTable.id, companyId));
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
    });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("CANCELLED");
    expect(await getCredit(companyId)).toBe(1_000_000);
  });

  it("APPROVE 하면 reviewStatus 만 APPROVED 가 되고 여신·주문상태는 불변", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    await db
      .update(companiesTable)
      .set({ availableCredit: (1_000_000 - 21000).toFixed(2) })
      .where(eq(companiesTable.id, companyId));
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
    });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });

    expect(res.status).toBe(200);
    expect(res.body.reviewStatus).toBe("APPROVED");
    expect(res.body.status).toBe("PENDING");
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);
  });

  it("동시 REJECT 2건: 1건 성공·1건 400, 여신은 정확히 1회만 복원", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    await db
      .update(companiesTable)
      .set({ availableCredit: (1_000_000 - 21000).toFixed(2) })
      .where(eq(companiesTable.id, companyId));
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
    });

    const fire = () =>
      request(app)
        .post(`/api/orders/${orderId}/review`)
        .set("Cookie", cookie)
        .send({ decision: "REJECT" });

    const [a, b] = await Promise.all([fire(), fire()]);
    const statuses = [a.status, b.status].sort();

    expect(statuses).toEqual([200, 400]);
    // 복원이 정확히 1회만 일어나 원래 여신으로 돌아와야 한다(이중 복원이면 초과).
    expect(await getCredit(companyId)).toBe(1_000_000);
  });
});

describe("PATCH /admin/orders/:id/status — 운영자 취소 여신 복원", () => {
  it("운영자가 취소하면 여신이 1회 복원되고, 이미 CANCELLED 면 400", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    await db
      .update(companiesTable)
      .set({ availableCredit: (1_000_000 - 21000).toFixed(2) })
      .where(eq(companiesTable.id, companyId));
    const orderId = await seedOrder({ companyId, userId, logipickAmount: 21000 });

    const cancelRes = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });
    expect(cancelRes.status).toBe(200);
    expect(await getCredit(companyId)).toBe(1_000_000);

    // 이미 취소된 주문의 추가 변경은 거부 — 중복 복원 없음.
    const againRes = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "PURCHASING" });
    expect(againRes.status).toBe(400);
    expect(await getCredit(companyId)).toBe(1_000_000);
  });
});

describe("인증·권한", () => {
  it("인증 없는 주문 생성은 401", async () => {
    const res = await request(app)
      .post("/api/orders")
      .send({
        items: [
          {
            productName: "x",
            quantity: 1,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/x",
            originalPrice: 1000,
          },
        ],
      });
    expect(res.status).toBe(401);
  });
});
