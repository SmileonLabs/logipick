import { afterAll, describe, expect, it } from "vitest";
import { createHmac } from "node:crypto";
import request from "supertest";
import { db, companiesTable, usersTable, ordersTable, orderItemsTable } from "@workspace/db";
import { inArray } from "drizzle-orm";
import app from "../app";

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

async function setupSuperAdmin(): Promise<{ companyId: number; userId: number; cookie: string }> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "관리자테스트 운영팀",
      businessNumber: `ADM-${uniq()}`,
      representativeName: "운영자",
      contactEmail: `admin-${uniq()}@example.com`,
      creditLimit: "1000000.00",
      availableCredit: "1000000.00",
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "운영자",
      email: `admin-user-${uniq()}@example.com`,
      passwordHash: "x",
      role: "SUPER_ADMIN",
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

async function seedOrder(opts: {
  companyId: number;
  userId: number;
  status?: (typeof ordersTable.$inferSelect)["status"];
  reviewStatus?: (typeof ordersTable.$inferSelect)["reviewStatus"];
}): Promise<number> {
  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber: `LP-ADM-${uniq()}`,
      userId: opts.userId,
      companyId: opts.companyId,
      totalAmount: "21000.00",
      logipickAmount: "21000.00",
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
    originalPrice: "21000.00",
    logipickPrice: "21000.00",
  });

  return order.id;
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

describe("GET /admin/stats — flaggedCount (검수 대기 건수, 전 회사)", () => {
  it("검수 대기(FLAGGED·미취소) 주문만 집계한다 (거절/취소된 FLAGGED 제외)", async () => {
    const { companyId, userId, cookie } = await setupSuperAdmin();

    // flaggedCount 는 전 회사 합계라 사전 데이터가 있을 수 있으므로 증분으로 검증한다.
    const before = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(before.status).toBe(200);
    const baseline = before.body.flaggedCount as number;

    // 검수 대기: FLAGGED + 미취소 (2건)
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    // REJECT 처리: status=CANCELLED, reviewStatus 는 FLAGGED 로 남음 → 제외
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "CANCELLED" });
    // 정상/승인 → 제외
    await seedOrder({ companyId, userId, reviewStatus: "NORMAL", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "APPROVED", status: "PURCHASING" });

    const after = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(after.status).toBe(200);
    expect(after.body.flaggedCount).toBe(baseline + 2);
  });

  it("검수 대기 주문이 없으면 flaggedCount 가 0 이다", async () => {
    const { companyId, userId, cookie } = await setupSuperAdmin();

    // 전 회사 합계라 이 회사에서만 주문 생성 후 증분 0 확인
    const before = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(before.status).toBe(200);
    const baseline = before.body.flaggedCount as number;

    // FLAGGED 없는 주문만 생성
    await seedOrder({ companyId, userId, reviewStatus: "NORMAL", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "APPROVED", status: "PURCHASING" });
    // REJECT(CANCELLED) 된 FLAGGED → 제외
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "CANCELLED" });

    const after = await request(app).get("/api/admin/stats").set("Cookie", cookie);
    expect(after.status).toBe(200);
    expect(after.body.flaggedCount).toBe(baseline); // 증분 없음 = 0건
  });
});

describe("GET /admin/orders?review=FLAGGED — 검수 대기 필터", () => {
  it("FLAGGED·미취소 주문만 반환한다 (거절/취소·정상·승인 제외)", async () => {
    const { companyId, userId, cookie } = await setupSuperAdmin();

    const flaggedA = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    const flaggedB = await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "CANCELLED" });
    await seedOrder({ companyId, userId, reviewStatus: "NORMAL", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "APPROVED", status: "PURCHASING" });

    // companyId 로 스코프해 다른 테스트 데이터와 격리.
    const res = await request(app)
      .get(`/api/admin/orders?review=FLAGGED&companyId=${companyId}`)
      .set("Cookie", cookie);

    expect(res.status).toBe(200);
    const ids = (res.body as Array<{ id: number; reviewStatus: string; status: string }>).map((o) => o.id);
    expect(ids.sort()).toEqual([flaggedA, flaggedB].sort());
    for (const o of res.body as Array<{ reviewStatus: string; status: string }>) {
      expect(o.reviewStatus).toBe("FLAGGED");
      expect(o.status).not.toBe("CANCELLED");
    }
  });
});

describe("GET /admin/orders — status 필터 단독·복합", () => {
  it("?status=PENDING 필터: PENDING 주문만 반환한다", async () => {
    const { companyId, userId, cookie } = await setupSuperAdmin();

    const pendingA = await seedOrder({ companyId, userId, status: "PENDING", reviewStatus: "NORMAL" });
    const pendingB = await seedOrder({ companyId, userId, status: "PENDING", reviewStatus: "FLAGGED" });
    await seedOrder({ companyId, userId, status: "PURCHASING", reviewStatus: "NORMAL" });
    await seedOrder({ companyId, userId, status: "CANCELLED", reviewStatus: "NORMAL" });

    const res = await request(app)
      .get(`/api/admin/orders?status=PENDING&companyId=${companyId}`)
      .set("Cookie", cookie);

    expect(res.status).toBe(200);
    const orders = res.body as Array<{ id: number; status: string }>;
    const ids = orders.map((o) => o.id);
    expect(ids.sort()).toEqual([pendingA, pendingB].sort());
    for (const o of orders) expect(o.status).toBe("PENDING");
  });

  it("?status=PENDING&review=FLAGGED 복합 필터: PENDING+FLAGGED 교집합만 반환한다", async () => {
    const { companyId, userId, cookie } = await setupSuperAdmin();

    // 교집합 대상: PENDING + FLAGGED (미취소)
    const target = await seedOrder({ companyId, userId, status: "PENDING", reviewStatus: "FLAGGED" });
    // status 일치하지만 review 다름 → 제외
    await seedOrder({ companyId, userId, status: "PENDING", reviewStatus: "NORMAL" });
    // review 일치하지만 status 다름 → 제외
    await seedOrder({ companyId, userId, status: "PURCHASING", reviewStatus: "FLAGGED" });
    // 둘 다 불일치 → 제외
    await seedOrder({ companyId, userId, status: "COMPLETED", reviewStatus: "APPROVED" });
    // FLAGGED+CANCELLED (review=FLAGGED 이지만 CANCELLED 이라 review 필터 제외 대상) → 제외
    await seedOrder({ companyId, userId, status: "CANCELLED", reviewStatus: "FLAGGED" });

    const res = await request(app)
      .get(`/api/admin/orders?status=PENDING&review=FLAGGED&companyId=${companyId}`)
      .set("Cookie", cookie);

    expect(res.status).toBe(200);
    const orders = res.body as Array<{ id: number; status: string; reviewStatus: string }>;
    expect(orders.map((o) => o.id)).toEqual([target]);
    expect(orders[0].status).toBe("PENDING");
    expect(orders[0].reviewStatus).toBe("FLAGGED");
  });
});
