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

async function setupCompany(): Promise<{ companyId: number; userId: number; cookie: string }> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "대시보드테스트 주식회사",
      businessNumber: `DB-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `dash-${uniq()}@example.com`,
      creditLimit: "1000000.00",
      availableCredit: "1000000.00",
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "사용자",
      email: `dash-user-${uniq()}@example.com`,
      passwordHash: "x",
      role: "ADMIN",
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
      orderNumber: `LP-DB-${uniq()}`,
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

describe("GET /dashboard/summary — pendingReviewCount (검수 대기 건수)", () => {
  it("검수 대기 중인(FLAGGED·미취소) 주문만 집계한다 (취소된 FLAGGED·NORMAL 제외)", async () => {
    const { companyId, userId, cookie } = await setupCompany();

    // 검수 대기: FLAGGED + 미취소 → 카운트 대상 (2건)
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "PENDING" });
    // REJECT 된 주문: status=CANCELLED 이나 reviewStatus 는 FLAGGED 로 남음 → 제외해야 함
    await seedOrder({ companyId, userId, reviewStatus: "FLAGGED", status: "CANCELLED" });
    // 정상 주문 → 제외
    await seedOrder({ companyId, userId, reviewStatus: "NORMAL", status: "PENDING" });
    // 승인 완료(APPROVED) → 제외
    await seedOrder({ companyId, userId, reviewStatus: "APPROVED", status: "PURCHASING" });

    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.pendingReviewCount).toBe(2);
  });

  it("검수 대기 주문이 없으면 0 을 반환한다", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    await seedOrder({ companyId, userId, reviewStatus: "NORMAL", status: "PENDING" });

    const res = await request(app)
      .get("/api/dashboard/summary")
      .set("Cookie", cookie);

    expect(res.status).toBe(200);
    expect(res.body.pendingReviewCount).toBe(0);
  });
});
