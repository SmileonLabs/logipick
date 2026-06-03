import { Router } from "express";
import { db, ordersTable, companiesTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { requireAuth } from "../lib/session";

const router = Router();

router.get("/dashboard/summary", requireAuth, async (req, res) => {
  const companyId = req.sessionCompanyId!;

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, companyId))
    .limit(1);

  if (!company) {
    res.status(404).json({ error: "회사 정보를 찾을 수 없습니다" });
    return;
  }

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

  const monthOrders = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.companyId, companyId),
        gte(ordersTable.createdAt, startOfMonth),
        lte(ordersTable.createdAt, endOfMonth)
      )
    );

  const currentMonthAmount = monthOrders
    .filter((o) => o.status !== "CANCELLED")
    .reduce((sum, o) => sum + parseFloat(o.logipickAmount), 0);

  const allOrders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.companyId, companyId));

  const pendingCount = allOrders.filter((o) => o.status === "PENDING").length;
  const purchasingCount = allOrders.filter((o) => o.status === "PURCHASING").length;
  const shippingCount = allOrders.filter((o) => o.status === "SHIPPING").length;
  // 이상 지출로 검수 대기 중인(FLAGGED) 주문. APPROVE 시 reviewStatus=APPROVED 로 빠지고,
  // REJECT 시 status=CANCELLED 가 되지만 reviewStatus 는 FLAGGED 로 남으므로 취소건은 제외한다.
  const pendingReviewCount = allOrders.filter(
    (o) => o.reviewStatus === "FLAGGED" && o.status !== "CANCELLED"
  ).length;

  const creditLimit = parseFloat(company.creditLimit);
  const availableCredit = parseFloat(company.availableCredit);

  res.json({
    creditLimit,
    availableCredit,
    usedCredit: creditLimit - availableCredit,
    currentMonthAmount,
    pendingCount,
    purchasingCount,
    shippingCount,
    pendingReviewCount,
  });
});

router.get("/dashboard/recent-orders", requireAuth, async (req, res) => {
  const companyId = req.sessionCompanyId!;

  const orders = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.companyId, companyId))
    .orderBy(sql`${ordersTable.createdAt} DESC`)
    .limit(5);

  res.json(
    orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      totalAmount: parseFloat(o.totalAmount),
      logipickAmount: parseFloat(o.logipickAmount),
      status: o.status,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
    }))
  );
});

export default router;
