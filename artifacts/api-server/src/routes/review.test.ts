import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// 이상 지출 분류(classifySpending)는 OpenAI 호출이므로 모킹한다. 기본 NORMAL, 케이스별 override.
// 다른 export(phraseBudgetSuggestion 등)는 원본 유지.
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
import { classifySpending } from "../lib/ai";

const mockedClassify = vi.mocked(classifySpending);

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

// 회사 + 지정 role 사용자를 만든다(검수 권한·교차회사 테스트용).
async function setupCompany(
  availableCredit: number,
  role: (typeof usersTable.$inferSelect)["role"] = "ADMIN"
): Promise<{ companyId: number; userId: number; cookie: string }> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "검수테스트 주식회사",
      businessNumber: `RV-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `review-${uniq()}@example.com`,
      creditLimit: availableCredit.toFixed(2),
      availableCredit: availableCredit.toFixed(2),
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "사용자",
      email: `review-user-${uniq()}@example.com`,
      passwordHash: "x",
      role,
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

// 주문을 직접 시드한다(status/reviewStatus 지정). 여신 차감은 별도로 다루지 않음(검수 의미 검증 위주).
async function seedOrder(opts: {
  companyId: number;
  userId: number;
  logipickAmount?: number;
  status?: (typeof ordersTable.$inferSelect)["status"];
  reviewStatus?: (typeof ordersTable.$inferSelect)["reviewStatus"];
}): Promise<number> {
  const amount = (opts.logipickAmount ?? 21000).toFixed(2);
  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber: `LP-RV-${uniq()}`,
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

beforeEach(() => {
  mockedClassify.mockReset();
  // 기본은 미플래그(NORMAL).
  mockedClassify.mockResolvedValue({ flagged: false, reason: null });
});

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (createdUserIds.length > 0) await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  if (createdCompanyIds.length > 0)
    await db.delete(companiesTable).where(inArray(companiesTable.id, createdCompanyIds));
});

describe("이상 지출 탐색 — 주문 생성 시 FLAGGED 판정", () => {
  it("AI가 부적합 판정하면 주문이 FLAGGED 로 생성되고(여신은 차감·상태 PENDING)", async () => {
    const { companyId, cookie } = await setupCompany(1_000_000);
    mockedClassify.mockResolvedValue({ flagged: true, reason: "개인 용도로 보이는 항목입니다" });

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          {
            productName: "게이밍 마우스",
            quantity: 2,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/flag",
            originalPrice: 10000,
          },
        ],
      });

    expect(res.status).toBe(201);
    createdOrderIds.push(res.body.id);
    expect(res.body.reviewStatus).toBe("FLAGGED");
    expect(res.body.flagReason).toBe("개인 용도로 보이는 항목입니다");
    expect(res.body.status).toBe("PENDING");

    // FLAGGED 여도 여신은 차감된다(보류는 검수 단계, 차감·PENDING 유지).
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(1_000_000 - 21000);
  });

  it("AI가 정상 판정하면 reviewStatus 는 NORMAL", async () => {
    const { cookie } = await setupCompany(1_000_000);

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", cookie)
      .send({
        items: [
          {
            productName: "A4 복사용지",
            quantity: 1,
            source: "NAVER",
            originalUrl: "https://shopping.naver.com/normal",
            originalPrice: 10000,
          },
        ],
      });

    expect(res.status).toBe(201);
    createdOrderIds.push(res.body.id);
    expect(res.body.reviewStatus).toBe("NORMAL");
    expect(res.body.flagReason).toBeNull();
  });
});

describe("FLAGGED 주문 진행 가드", () => {
  it("FLAGGED 주문은 PURCHASING 등 진행이 거부되고(400) CANCELLED 만 허용된다", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED" });

    const progressRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "PURCHASING" });
    expect(progressRes.status).toBe(400);

    const cancelRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "CANCELLED" });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.status).toBe("CANCELLED");
  });

  it("운영자 경로(admin)도 FLAGGED 주문 진행을 거부한다", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000, "SUPER_ADMIN");
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED" });

    const res = await request(app)
      .patch(`/api/admin/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "PURCHASING" });
    expect(res.status).toBe(400);
  });
});

describe("POST /orders/:id/review — 검수 대상·권한 가드", () => {
  it("검수 대상(FLAGGED)이 아닌 주문 검수는 400", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "NORMAL" });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });
    expect(res.status).toBe(400);
  });

  it("이미 취소된 주문은 검수할 수 없다 (400)", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({
      companyId,
      userId,
      reviewStatus: "FLAGGED",
      status: "CANCELLED",
    });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });
    expect(res.status).toBe(400);
  });

  it("다른 회사 매니저는 남의 회사 주문을 검수할 수 없다 (404)", async () => {
    const a = await setupCompany(1_000_000);
    const orderId = await seedOrder({ companyId: a.companyId, userId: a.userId, reviewStatus: "FLAGGED" });

    // 다른 회사의 매니저.
    const b = await setupCompany(1_000_000);

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", b.cookie)
      .send({ decision: "APPROVE" });
    expect(res.status).toBe(404);

    // a 회사 주문 검수상태는 그대로여야 한다.
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    expect(order.reviewStatus).toBe("FLAGGED");
  });

  it("권한 없는 일반 사원(EMPLOYEE)의 검수는 403", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000, "EMPLOYEE");
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED" });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });
    expect(res.status).toBe(403);
  });

  it("인증 없는 검수 요청은 401", async () => {
    const res = await request(app)
      .post(`/api/orders/1/review`)
      .send({ decision: "APPROVE" });
    expect(res.status).toBe(401);
  });
});

describe("POST /orders/:id/review — 여신 정합성 보호", () => {
  // FLAGGED 주문 생성 시 여신은 이미 차감된 상태(availableCredit = creditLimit − logipickAmount).
  // 승인은 차감된 여신을 그대로 유지해야 하고, 거절은 정확히 logipickAmount 만큼 복원해야 한다.

  it("APPROVE 후 reviewStatus=APPROVED + 여신은 차감된 채로 불변", async () => {
    // 여신 초기: 1,000,000 − 21,000 = 979,000 (FLAGGED 주문 생성 시 이미 차감됐다고 가정).
    const { companyId, userId, cookie } = await setupCompany(979_000);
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
    // 승인은 진행을 허용할 뿐 여신을 복원하지 않는다.
    expect(res.body.status).toBe("PENDING");

    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000);
  });

  it("REJECT 후 status=CANCELLED + 여신이 logipickAmount 만큼 정확히 복원된다", async () => {
    // 여신 초기: 1,000,000 − 21,000 = 979,000 → REJECT 시 1,000,000 으로 복원.
    const { companyId, userId, cookie } = await setupCompany(979_000);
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

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    expect(order.status).toBe("CANCELLED");

    // 거절 시 여신이 정확히 logipickAmount(21000) 만큼 복원되어야 한다.
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000 + 21_000);
  });

  it("이미 CANCELLED 인 주문 재검수 시도 → 400 (여신 변화 없음)", async () => {
    // CANCELLED terminal 가드: 취소된 주문은 검수 경로로도 재접근 불가.
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
      status: "CANCELLED",
    });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });

    expect(res.status).toBe(400);

    // 이미 취소된 주문이므로 여신에 변화가 없어야 한다 (중복 복원 방지).
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(1_000_000);
  });

  it("이미 APPROVED 인 주문 재검수 시도 → 400 (여신 변화 없음)", async () => {
    // reviewStatus=APPROVED 주문은 FLAGGED 가 아니므로 재검수 불가.
    const { companyId, userId, cookie } = await setupCompany(979_000);
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "APPROVED",
    });

    const approveAgainRes = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });

    expect(approveAgainRes.status).toBe(400);

    const rejectAgainRes = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });

    expect(rejectAgainRes.status).toBe(400);

    // 두 번 다 거부되어 여신은 변하지 않아야 한다.
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000);
  });
});

describe("POST /orders/:id/review — 승인/거절 결과", () => {
  it("APPROVE → reviewStatus=APPROVED (주문 상태·여신은 그대로)", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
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
    // 승인은 진행을 허용할 뿐 주문 상태/여신을 바꾸지 않는다.
    expect(res.body.status).toBe("PENDING");

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    expect(order.reviewStatus).toBe("APPROVED");
    expect(order.status).toBe("PENDING");

    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(1_000_000);
  });

  it("APPROVE 후에는 진행(PURCHASING) 상태 변경이 허용된다", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED" });

    const approveRes = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });
    expect(approveRes.status).toBe(200);

    const progressRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set("Cookie", cookie)
      .send({ status: "PURCHASING" });
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.status).toBe("PURCHASING");
  });

  it("REJECT → 주문 CANCELLED + 여신이 logipickAmount 만큼 복원된다", async () => {
    // 회사가 이미 21000 만큼 차감된 상태(979000)라고 가정 → REJECT 시 1_000_000 으로 복원.
    const { companyId, userId, cookie } = await setupCompany(979_000);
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

    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    expect(order.status).toBe("CANCELLED");

    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000 + 21000);
  });

  it("REJECT 로 취소된 주문은 다시 검수할 수 없다 (여신 중복 복원 방지)", async () => {
    const { companyId, userId, cookie } = await setupCompany(979_000);
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
    });

    const first = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });
    expect(first.status).toBe(200);

    const second = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });
    expect(second.status).toBe(400);

    // 여신은 정확히 1회만 복원되어야 한다.
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000 + 21000);
  });

  it("APPROVE 후 REJECT 시도 시 400 — non-FLAGGED 가드 (여신 변화 없음)", async () => {
    // 회사가 이미 21000 만큼 차감된 상태(979000)라고 가정.
    const { companyId, userId, cookie } = await setupCompany(979_000);
    const orderId = await seedOrder({
      companyId,
      userId,
      logipickAmount: 21000,
      reviewStatus: "FLAGGED",
    });

    // 1) APPROVE
    const approveRes = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "APPROVE" });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.reviewStatus).toBe("APPROVED");

    // 2) REJECT 시도 → reviewStatus 가 FLAGGED 가 아니므로 400
    const rejectRes = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "REJECT" });
    expect(rejectRes.status).toBe(400);

    // 여신은 복원되지 않아야 한다 (여기서는 seedOrder 가 여신을 차감하지 않았으므로 979000 그대로).
    const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
    expect(parseFloat(c.availableCredit)).toBe(979_000);
  });

  it("잘못된 decision 값은 400", async () => {
    const { companyId, userId, cookie } = await setupCompany(1_000_000);
    const orderId = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED" });

    const res = await request(app)
      .post(`/api/orders/${orderId}/review`)
      .set("Cookie", cookie)
      .send({ decision: "MAYBE" });
    expect(res.status).toBe(400);

    // 검수 상태는 그대로.
    const [order] = await db.select().from(ordersTable).where(eq(ordersTable.id, orderId));
    expect(order.reviewStatus).toBe("FLAGGED");
  });
});
