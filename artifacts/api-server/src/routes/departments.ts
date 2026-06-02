import { Router } from "express";
import { db, ordersTable, departmentsTable, departmentBudgetsTable } from "@workspace/db";
import { eq, and, ne, sql, inArray } from "drizzle-orm";
import { requireCompanyManager } from "../lib/session";
import { analyzeBurnRate, WINDOW_DAYS, type BurnRateResult } from "../lib/burnRate";
import { phraseBudgetSuggestion } from "../lib/ai";
import { UpdateDepartmentBudgetBody, UpdateDepartmentBudgetParams } from "@workspace/api-zod";

const router = Router();

function currentPeriod(now: Date): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

// 부서별 이번 달 소비 + 최근 90일 소비 집계 (취소 주문 제외). 회사 단위로 스코프.
async function loadDepartmentSpend(companyId: number, now: Date) {
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const windowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - WINDOW_DAYS);

  const rows = await db
    .select({
      departmentId: ordersTable.departmentId,
      monthSpend: sql<string>`coalesce(sum(${ordersTable.logipickAmount}) filter (where ${ordersTable.createdAt} >= ${monthStart.toISOString()}), 0)`,
      windowSpend: sql<string>`coalesce(sum(${ordersTable.logipickAmount}) filter (where ${ordersTable.createdAt} >= ${windowStart.toISOString()}), 0)`,
    })
    .from(ordersTable)
    .where(and(eq(ordersTable.companyId, companyId), ne(ordersTable.status, "CANCELLED")))
    .groupBy(ordersTable.departmentId);

  const map = new Map<number, { monthSpend: number; windowSpend: number }>();
  for (const r of rows) {
    if (r.departmentId == null) continue;
    map.set(r.departmentId, {
      monthSpend: parseFloat(r.monthSpend),
      windowSpend: parseFloat(r.windowSpend),
    });
  }
  return map;
}

async function buildInsight(result: BurnRateResult) {
  const suggestion = await phraseBudgetSuggestion({
    departmentName: result.departmentName,
    status: result.status,
    budgetAmount: result.budgetAmount,
    currentMonthSpend: result.currentMonthSpend,
    projectedMonthlySpend: result.projectedMonthlySpend,
    daysUntilExhaustion: result.daysUntilExhaustion,
    recommendedLimit: result.recommendedLimit,
  });
  return { ...result, suggestion };
}

// GET /departments/insights — 회사 부서별 Burn Rate 분석 + 제안.
router.get("/departments/insights", requireCompanyManager, async (req, res) => {
  const companyId = req.sessionCompanyId!;
  const now = new Date();
  const period = currentPeriod(now);

  const departments = await db
    .select()
    .from(departmentsTable)
    .where(eq(departmentsTable.companyId, companyId));

  const budgetMap = new Map<number, number>();
  const deptIds = departments.map((d) => d.id);
  if (deptIds.length > 0) {
    // 회사 소속 부서로 스코프 (멀티테넌트 격리).
    const budgets = await db
      .select()
      .from(departmentBudgetsTable)
      .where(
        and(eq(departmentBudgetsTable.period, period), inArray(departmentBudgetsTable.departmentId, deptIds))
      );
    for (const b of budgets) budgetMap.set(b.departmentId, parseFloat(b.amount));
  }

  const spendMap = await loadDepartmentSpend(companyId, now);

  const insights = await Promise.all(
    departments.map((dept) => {
      const spend = spendMap.get(dept.id) ?? { monthSpend: 0, windowSpend: 0 };
      const result = analyzeBurnRate({
        departmentId: dept.id,
        departmentName: dept.name,
        budgetAmount: budgetMap.has(dept.id) ? budgetMap.get(dept.id)! : null,
        currentMonthSpend: spend.monthSpend,
        windowSpend: spend.windowSpend,
        now,
      });
      return buildInsight(result);
    })
  );

  // 위험도 높은 순으로 정렬 (EXCEEDED > AT_RISK > NO_BUDGET > ON_TRACK).
  const rank: Record<string, number> = { EXCEEDED: 0, AT_RISK: 1, NO_BUDGET: 2, ON_TRACK: 3 };
  insights.sort((a, b) => rank[a.status] - rank[b.status]);

  res.json(insights);
});

// PATCH /departments/:id/budget — 부서 월 예산 한도 수동 조정 (추천 승인).
router.patch("/departments/:id/budget", requireCompanyManager, async (req, res) => {
  const parsedParams = UpdateDepartmentBudgetParams.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({ error: "잘못된 부서 ID입니다" });
    return;
  }
  const parsed = UpdateDepartmentBudgetBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 예산 데이터입니다", details: parsed.error.flatten() });
    return;
  }

  const departmentId = parsedParams.data.id;
  const { amount } = parsed.data;
  if (!(amount > 0)) {
    res.status(400).json({ error: "예산 한도는 0보다 커야 합니다" });
    return;
  }

  const companyId = req.sessionCompanyId!;
  const now = new Date();
  const period = currentPeriod(now);
  // 현재 달만 조정 가능 — 다른 기간을 받으면 반환 인사이트(이번 달 소진 분석)와 불일치하므로 거부.
  if (parsed.data.period && parsed.data.period !== period) {
    res.status(400).json({ error: "현재 달의 예산만 조정할 수 있습니다" });
    return;
  }

  // 같은 회사 부서인지 검증 (다른 회사 부서 변경 방지).
  const [dept] = await db
    .select()
    .from(departmentsTable)
    .where(and(eq(departmentsTable.id, departmentId), eq(departmentsTable.companyId, companyId)))
    .limit(1);
  if (!dept) {
    res.status(404).json({ error: "부서를 찾을 수 없습니다" });
    return;
  }

  // upsert (departmentId, period) 유니크 제약 기준.
  await db
    .insert(departmentBudgetsTable)
    .values({ departmentId, period, amount: amount.toString() })
    .onConflictDoUpdate({
      target: [departmentBudgetsTable.departmentId, departmentBudgetsTable.period],
      set: { amount: amount.toString(), updatedAt: new Date() },
    });

  // 갱신된 인사이트(이번 달 기준)를 반환.
  const spendMap = await loadDepartmentSpend(companyId, now);
  const spend = spendMap.get(departmentId) ?? { monthSpend: 0, windowSpend: 0 };
  const result = analyzeBurnRate({
    departmentId,
    departmentName: dept.name,
    budgetAmount: amount,
    currentMonthSpend: spend.monthSpend,
    windowSpend: spend.windowSpend,
    now,
  });
  const insight = await buildInsight(result);
  res.json(insight);
});

export default router;
