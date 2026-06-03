import { afterAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// AI 표현(phraseBudgetSuggestion)은 OpenAI 호출이므로 결정론적으로 모킹한다.
// 분석 수치(status/recommendedLimit 등)는 burnRate.ts에서 결정론적으로 계산되므로 영향 없음.
vi.mock("../lib/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/ai")>();
  return {
    ...actual,
    phraseBudgetSuggestion: vi.fn(async () => "테스트 예산 제안 문장"),
  };
});

import request from "supertest";
import {
  db,
  companiesTable,
  usersTable,
  ordersTable,
  orderItemsTable,
  departmentsTable,
  departmentBudgetsTable,
} from "@workspace/db";
import { inArray } from "drizzle-orm";
import app from "../app";
import { WINDOW_DAYS } from "../lib/burnRate";

function sessionCookie(userId: number, companyId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET as string).update(payload).digest("base64url");
  return `logipick_session=${payload}.${sig}`;
}

const createdCompanyIds: number[] = [];
const createdUserIds: number[] = [];
const createdOrderIds: number[] = [];
const createdDepartmentIds: number[] = [];

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}`;
}

// burnRate.ts 와 동일한 공식으로 recommendedLimit 을 계산 (회귀 보호용 기대값).
function expectedRecommendedLimit(windowSpend: number, daysInMonth: number): number {
  const daily = windowSpend / WINDOW_DAYS;
  const projected = Math.round(daily * daysInMonth);
  return Math.ceil((projected * 1.1) / 10_000) * 10_000;
}

// 현재 달의 일수.
function daysInCurrentMonth(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

// 회사 + ADMIN 사용자(requireCompanyManager 통과)를 생성한다.
async function setupCompany(): Promise<{ companyId: number; userId: number; cookie: string }> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "예산테스트 주식회사",
      businessNumber: `BU-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `budget-${uniq()}@example.com`,
      creditLimit: "99999999.00",
      availableCredit: "99999999.00",
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "구매팀장",
      email: `budget-admin-${uniq()}@example.com`,
      passwordHash: "x",
      role: "ADMIN",
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

// 일반 직원(EMPLOYEE) 계정 — requireCompanyManager 실패 확인용.
async function setupEmployee(companyId: number): Promise<{ userId: number; cookie: string }> {
  const [user] = await db
    .insert(usersTable)
    .values({
      companyId,
      name: "직원",
      email: `budget-emp-${uniq()}@example.com`,
      passwordHash: "x",
      role: "EMPLOYEE",
    })
    .returning();
  createdUserIds.push(user.id);
  return { userId: user.id, cookie: sessionCookie(user.id, companyId) };
}

async function setupDepartment(companyId: number, name = "개발팀"): Promise<number> {
  const [dept] = await db
    .insert(departmentsTable)
    .values({ companyId, name: `${name}-${uniq()}` })
    .returning();
  createdDepartmentIds.push(dept.id);
  return dept.id;
}

// 취소되지 않은 주문을 departmentId 와 함께 시드한다.
// createdAt 을 명시하면 90일 경계 테스트에 사용할 수 있다.
async function seedOrder(opts: {
  companyId: number;
  userId: number;
  departmentId: number;
  logipickAmount: number;
  createdAt?: Date;
}): Promise<number> {
  const amount = opts.logipickAmount.toFixed(2);
  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber: `LP-BU-${uniq()}`,
      userId: opts.userId,
      companyId: opts.companyId,
      departmentId: opts.departmentId,
      totalAmount: amount,
      logipickAmount: amount,
      status: "PENDING",
      reviewStatus: "NORMAL",
      ...(opts.createdAt ? { createdAt: opts.createdAt } : {}),
    })
    .returning();
  createdOrderIds.push(order.id);

  await db.insert(orderItemsTable).values({
    orderId: order.id,
    productName: "테스트 상품",
    quantity: 1,
    source: "NAVER",
    originalUrl: `https://shopping.naver.com/budget-${uniq()}`,
    originalPrice: amount,
    logipickPrice: amount,
  });

  return order.id;
}

async function setBudget(departmentId: number, amount: number): Promise<void> {
  const now = new Date();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  await db
    .insert(departmentBudgetsTable)
    .values({ departmentId, period, amount: amount.toFixed(2) })
    .onConflictDoUpdate({
      target: [departmentBudgetsTable.departmentId, departmentBudgetsTable.period],
      set: { amount: amount.toFixed(2) },
    });
}

afterAll(async () => {
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  // budgets 는 departments 삭제 시 cascade 되지 않으므로 먼저 삭제.
  if (createdDepartmentIds.length > 0) {
    await db
      .delete(departmentBudgetsTable)
      .where(inArray(departmentBudgetsTable.departmentId, createdDepartmentIds));
    await db.delete(departmentsTable).where(inArray(departmentsTable.id, createdDepartmentIds));
  }
  if (createdUserIds.length > 0) await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  if (createdCompanyIds.length > 0)
    await db.delete(companiesTable).where(inArray(companiesTable.id, createdCompanyIds));
});

// ──────────────────────────────────────────────────────────
// GET /departments/insights
// ──────────────────────────────────────────────────────────
describe("GET /departments/insights — Burn Rate 상태 판정 및 수치 검증", () => {
  it("인증 없이 접근하면 401", async () => {
    const res = await request(app).get("/api/departments/insights");
    expect(res.status).toBe(401);
  });

  it("EMPLOYEE 역할은 403", async () => {
    const { companyId } = await setupCompany();
    const { cookie } = await setupEmployee(companyId);
    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(403);
  });

  it("NO_BUDGET — 예산 행 없으면 status=NO_BUDGET, recommendedLimit 이 공식과 정확히 일치", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "노예산팀");
    // windowSpend = 30000, dailyBurnRate = 333.33..., recommendedLimit = roundUp(projected*1.1, 10000)
    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 30_000 });

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{ departmentId: number; status: string; recommendedLimit: number | null; projectedMonthlySpend: number }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("NO_BUDGET");

    // 기대 recommendedLimit: 공식과 동일하게 계산해 회귀를 정확히 감지한다.
    const dim = daysInCurrentMonth();
    const expected = expectedRecommendedLimit(30_000, dim);
    expect(insight!.recommendedLimit).toBe(expected);
    // projectedMonthlySpend 도 공식과 일치해야 한다.
    expect(insight!.projectedMonthlySpend).toBe(Math.round((30_000 / WINDOW_DAYS) * dim));
  });

  it("ON_TRACK — 예산 충분하고 소비 없으면 status=ON_TRACK, recommendedLimit=null", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "안정팀");
    await setBudget(deptId, 10_000_000); // 한도 1000만

    // 주문 없음 → dailyBurnRate=0 → ON_TRACK
    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{ departmentId: number; status: string; recommendedLimit: number | null; dailyBurnRate: number }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("ON_TRACK");
    expect(insight!.recommendedLimit).toBeNull();
    expect(insight!.dailyBurnRate).toBe(0);
  });

  it("EXCEEDED — 이번 달 소비가 예산을 초과하면 status=EXCEEDED, daysUntilExhaustion=0, recommendedLimit 정확", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "초과팀");
    await setBudget(deptId, 50_000);
    // monthSpend = 60000 > 예산 50000 → EXCEEDED
    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 60_000 });

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{
        departmentId: number;
        status: string;
        recommendedLimit: number | null;
        daysUntilExhaustion: number | null;
      }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("EXCEEDED");
    expect(insight!.daysUntilExhaustion).toBe(0);

    const dim = daysInCurrentMonth();
    const expected = expectedRecommendedLimit(60_000, dim);
    expect(insight!.recommendedLimit).toBe(expected);
  });

  it("AT_RISK — 잔여 < 일평균 소비(소진일=오늘) → status=AT_RISK, recommendedLimit 정확", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "위험팀");
    // 예산=100000, monthSpend=99000 → 잔여=1000
    // dailyBurnRate = 99000/90 ≈ 1100 → daysUntilExhaustion = floor(1000/1100) = 0
    // 소진일 = 오늘 ≤ 월말 → AT_RISK (날짜 무관 robust)
    await setBudget(deptId, 100_000);
    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 99_000 });

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{ departmentId: number; status: string; recommendedLimit: number | null }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("AT_RISK");

    const dim = daysInCurrentMonth();
    const expected = expectedRecommendedLimit(99_000, dim);
    expect(insight!.recommendedLimit).toBe(expected);
  });

  it("CANCELLED 주문은 소비 집계에서 제외된다", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "취소팀");
    await setBudget(deptId, 100_000);

    // CANCELLED 주문 200000 — 집계 제외 대상
    const amount = (200_000).toFixed(2);
    const [order] = await db
      .insert(ordersTable)
      .values({
        orderNumber: `LP-BU-CANCEL-${uniq()}`,
        userId,
        companyId,
        departmentId: deptId,
        totalAmount: amount,
        logipickAmount: amount,
        status: "CANCELLED",
        reviewStatus: "NORMAL",
      })
      .returning();
    createdOrderIds.push(order.id);
    await db.insert(orderItemsTable).values({
      orderId: order.id,
      productName: "취소 상품",
      quantity: 1,
      source: "NAVER",
      originalUrl: `https://shopping.naver.com/cancel-${uniq()}`,
      originalPrice: amount,
      logipickPrice: amount,
    });

    // CANCELLED 200000은 무시 → windowSpend=0, dailyBurnRate=0 → ON_TRACK
    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{ departmentId: number; status: string; currentMonthSpend: number; dailyBurnRate: number }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("ON_TRACK");
    expect(insight!.currentMonthSpend).toBe(0);
    expect(insight!.dailyBurnRate).toBe(0);
  });

  it("90일 경계 — 89일 전 주문은 집계 포함, 91일 전 주문은 제외된다", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "경계팀");
    // 예산 없음(NO_BUDGET) → status=NO_BUDGET, recommendedLimit 으로 windowSpend 반영 여부 확인

    const now = new Date();
    // 89일 전: 창 내부 → windowSpend 에 포함
    const inside = new Date(now);
    inside.setDate(inside.getDate() - 89);
    // 91일 전: 창 외부 → windowSpend 에서 제외
    const outside = new Date(now);
    outside.setDate(outside.getDate() - 91);

    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 10_000, createdAt: inside });
    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 50_000, createdAt: outside });

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const insight = (
      res.body as Array<{
        departmentId: number;
        status: string;
        recommendedLimit: number | null;
        projectedMonthlySpend: number;
        dailyBurnRate: number;
      }>
    ).find((i) => i.departmentId === deptId);
    expect(insight).toBeDefined();
    expect(insight!.status).toBe("NO_BUDGET");

    // windowSpend = 10000 (89일 전 주문만 포함), 50000 은 창 밖이라 제외됨.
    const dim = daysInCurrentMonth();
    // dailyBurnRate = Math.round(10000/90) = 111 (반환값은 round 후 정수)
    expect(insight!.dailyBurnRate).toBe(Math.round(10_000 / WINDOW_DAYS));
    // projectedMonthlySpend = Math.round((10000/90) * daysInMonth)
    expect(insight!.projectedMonthlySpend).toBe(Math.round((10_000 / WINDOW_DAYS) * dim));
    // recommendedLimit 은 창 내부 10000 기준
    expect(insight!.recommendedLimit).toBe(expectedRecommendedLimit(10_000, dim));
    // 50000 이 포함됐다면 recommendedLimit 은 훨씬 클 것 — 그 값이 아님을 명시 확인
    const wrongLimit = expectedRecommendedLimit(60_000, dim); // 10000+50000
    expect(insight!.recommendedLimit).not.toBe(wrongLimit);
  });

  it("다른 회사 부서는 응답에 포함되지 않는다(회사 스코프)", async () => {
    const { companyId: compA, cookie: cookieA } = await setupCompany();
    const { companyId: compB } = await setupCompany();
    const deptA = await setupDepartment(compA, "A팀");
    const deptB = await setupDepartment(compB, "B팀");

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookieA);
    expect(res.status).toBe(200);

    const ids = (res.body as Array<{ departmentId: number }>).map((i) => i.departmentId);
    expect(ids).toContain(deptA);
    expect(ids).not.toContain(deptB);
  });

  it("위험도 정렬 — EXCEEDED > AT_RISK > NO_BUDGET > ON_TRACK", async () => {
    const { companyId, userId, cookie } = await setupCompany();

    // ON_TRACK: 예산 충분, 소비 없음
    const onTrack = await setupDepartment(companyId, "정렬-안정팀");
    await setBudget(onTrack, 10_000_000);

    // NO_BUDGET: 예산 없음, 소비 약간
    const noBudget = await setupDepartment(companyId, "정렬-노예산팀");
    await seedOrder({ companyId, userId, departmentId: noBudget, logipickAmount: 5_000 });

    // AT_RISK: 잔여 < 일평균
    const atRisk = await setupDepartment(companyId, "정렬-위험팀");
    await setBudget(atRisk, 100_000);
    await seedOrder({ companyId, userId, departmentId: atRisk, logipickAmount: 99_000 });

    // EXCEEDED: 소비 > 예산
    const exceeded = await setupDepartment(companyId, "정렬-초과팀");
    await setBudget(exceeded, 50_000);
    await seedOrder({ companyId, userId, departmentId: exceeded, logipickAmount: 60_000 });

    const res = await request(app).get("/api/departments/insights").set("Cookie", cookie);
    expect(res.status).toBe(200);

    const body = res.body as Array<{ departmentId: number; status: string }>;
    const filtered = body.filter((i) => [onTrack, noBudget, atRisk, exceeded].includes(i.departmentId));
    const statuses = filtered.map((i) => i.status);

    const exceededIdx = statuses.indexOf("EXCEEDED");
    const atRiskIdx = statuses.indexOf("AT_RISK");
    const noBudgetIdx = statuses.indexOf("NO_BUDGET");
    const onTrackIdx = statuses.indexOf("ON_TRACK");

    expect(exceededIdx).toBeGreaterThanOrEqual(0);
    expect(atRiskIdx).toBeGreaterThanOrEqual(0);
    expect(noBudgetIdx).toBeGreaterThanOrEqual(0);
    expect(onTrackIdx).toBeGreaterThanOrEqual(0);

    expect(exceededIdx).toBeLessThan(atRiskIdx);
    expect(atRiskIdx).toBeLessThan(noBudgetIdx);
    expect(noBudgetIdx).toBeLessThan(onTrackIdx);
  });
});

// ──────────────────────────────────────────────────────────
// PATCH /departments/:id/budget
// ──────────────────────────────────────────────────────────
describe("PATCH /departments/:id/budget — 예산 한도 upsert", () => {
  it("인증 없이 접근하면 401", async () => {
    const res = await request(app).patch("/api/departments/999/budget").send({ amount: 100000 });
    expect(res.status).toBe(401);
  });

  it("EMPLOYEE 역할은 403", async () => {
    const { companyId } = await setupCompany();
    const { cookie } = await setupEmployee(companyId);
    const deptId = await setupDepartment(companyId);
    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 100_000 });
    expect(res.status).toBe(403);
  });

  it("다른 회사 부서를 변경하려 하면 404", async () => {
    const { companyId: compA, cookie: cookieA } = await setupCompany();
    const { companyId: compB } = await setupCompany();
    const deptB = await setupDepartment(compB, "타사팀");

    const res = await request(app)
      .patch(`/api/departments/${deptB}/budget`)
      .set("Cookie", cookieA)
      .send({ amount: 100_000 });
    expect(res.status).toBe(404);
  });

  it("amount=0 이하면 400", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId);

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 0 });
    expect(res.status).toBe(400);
  });

  it("과거 기간(period)을 지정하면 400", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId);

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 100_000, period: "2020-01" });
    expect(res.status).toBe(400);
  });

  it("정상 upsert — 응답에 갱신된 인사이트가 포함되고, budgetAmount·status·suggestion 이 정확하다", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "한도조정팀");

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 500_000 });

    expect(res.status).toBe(200);
    const body = res.body as {
      departmentId: number;
      budgetAmount: number;
      status: string;
      recommendation?: string;
      suggestion: string;
      recommendedLimit: number | null;
    };
    expect(body.departmentId).toBe(deptId);
    expect(body.budgetAmount).toBe(500_000);
    // 소비 없음 → dailyBurnRate=0 → ON_TRACK, recommendedLimit=null
    expect(body.status).toBe("ON_TRACK");
    expect(body.recommendedLimit).toBeNull();
    // AI 제안 문장은 모킹값으로 반환됨
    expect(body.suggestion).toBe("테스트 예산 제안 문장");
  });

  it("두 번 PATCH 하면 금액이 업데이트(upsert) 된다", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "반복수정팀");

    await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 100_000 });

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 999_000 });

    expect(res.status).toBe(200);
    expect((res.body as { budgetAmount: number }).budgetAmount).toBe(999_000);
  });

  it("현재 달 period 를 명시해도 허용됨", async () => {
    const { companyId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "명시기간팀");
    const now = new Date();
    const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 200_000, period: currentPeriod });
    expect(res.status).toBe(200);
    expect((res.body as { budgetAmount: number }).budgetAmount).toBe(200_000);
  });

  it("PATCH 후 반환 인사이트의 recommendedLimit 이 공식과 정확히 일치한다(EXCEEDED 케이스)", async () => {
    const { companyId, userId, cookie } = await setupCompany();
    const deptId = await setupDepartment(companyId, "패치후검증팀");
    // 소비 60000 → PATCH 로 예산 50000 설정 → EXCEEDED
    await seedOrder({ companyId, userId, departmentId: deptId, logipickAmount: 60_000 });

    const res = await request(app)
      .patch(`/api/departments/${deptId}/budget`)
      .set("Cookie", cookie)
      .send({ amount: 50_000 });

    expect(res.status).toBe(200);
    const body = res.body as { status: string; recommendedLimit: number | null };
    expect(body.status).toBe("EXCEEDED");

    const dim = daysInCurrentMonth();
    const expected = expectedRecommendedLimit(60_000, dim);
    expect(body.recommendedLimit).toBe(expected);
  });
});
