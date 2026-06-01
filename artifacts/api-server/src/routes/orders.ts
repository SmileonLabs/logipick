import { Router } from "express";
import { db, ordersTable, orderItemsTable, companiesTable, usersTable } from "@workspace/db";
import { eq, and, sql, gte, lte } from "drizzle-orm";
import { requireAuth } from "../lib/session";
import { calculateLogipickPrice, calculateOrderLogipickTotal, calculateOrderOriginalTotal } from "../lib/margin";
import { generateOrderNumber } from "../lib/orderNumber";
import { CreateOrderBody, UpdateOrderStatusBody, UpdateOrderStatusParams } from "@workspace/api-zod";

const router = Router();

function formatOrder(o: typeof ordersTable.$inferSelect, user?: { id: number; name: string; email: string }) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    totalAmount: parseFloat(o.totalAmount),
    logipickAmount: parseFloat(o.logipickAmount),
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    ...(user ? { user } : {}),
  };
}

router.get("/orders", requireAuth, async (req, res) => {
  const companyId = req.sessionCompanyId!;
  const { status, month } = req.query as { status?: string; month?: string };

  let query = db
    .select({ order: ordersTable, user: { id: usersTable.id, name: usersTable.name, email: usersTable.email } })
    .from(ordersTable)
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .where(eq(ordersTable.companyId, companyId))
    .$dynamic();

  const conditions = [eq(ordersTable.companyId, companyId)];

  if (status) {
    conditions.push(eq(ordersTable.status, status as any));
  }

  if (month) {
    const [year, monthNum] = month.split("-").map(Number);
    const start = new Date(year, monthNum - 1, 1);
    const end = new Date(year, monthNum, 0, 23, 59, 59);
    conditions.push(gte(ordersTable.createdAt, start));
    conditions.push(lte(ordersTable.createdAt, end));
  }

  const rows = await db
    .select({ order: ordersTable, user: { id: usersTable.id, name: usersTable.name, email: usersTable.email } })
    .from(ordersTable)
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .where(and(...conditions))
    .orderBy(sql`${ordersTable.createdAt} DESC`);

  res.json(rows.map((r) => formatOrder(r.order, r.user ?? undefined)));
});

router.post("/orders", requireAuth, async (req, res) => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 주문 데이터입니다", details: parsed.error.flatten() });
    return;
  }

  const { items } = parsed.data;
  const userId = req.sessionUserId!;
  const companyId = req.sessionCompanyId!;

  // Calculate totals
  const itemsWithNumbers = items.map((item) => ({
    ...item,
    originalPrice: item.originalPrice,
    quantity: item.quantity ?? 1,
  }));

  const totalAmount = calculateOrderOriginalTotal(itemsWithNumbers);
  const logipickAmount = calculateOrderLogipickTotal(itemsWithNumbers);

  // Fetch company and check credit
  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, companyId))
    .limit(1);

  if (!company) {
    res.status(500).json({ error: "회사 정보를 찾을 수 없습니다" });
    return;
  }

  const availableCredit = parseFloat(company.availableCredit);
  if (logipickAmount > availableCredit) {
    res.status(400).json({
      error: "여신 한도 초과",
      message: `주문 금액(${logipickAmount.toLocaleString()}원)이 잔여 여신 한도(${availableCredit.toLocaleString()}원)를 초과합니다.`,
      availableCredit,
      requiredAmount: logipickAmount,
    });
    return;
  }

  const orderNumber = generateOrderNumber();

  // Create order
  const [order] = await db
    .insert(ordersTable)
    .values({
      orderNumber,
      userId,
      companyId,
      totalAmount: totalAmount.toString(),
      logipickAmount: logipickAmount.toString(),
      status: "PENDING",
    })
    .returning();

  // Create order items
  await db.insert(orderItemsTable).values(
    itemsWithNumbers.map((item) => ({
      orderId: order.id,
      productName: item.productName,
      optionInfo: item.optionInfo ?? null,
      quantity: item.quantity,
      source: item.source as "COUPANG" | "NAVER",
      originalUrl: item.originalUrl,
      originalPrice: item.originalPrice.toString(),
      logipickPrice: calculateLogipickPrice(item.originalPrice).toString(),
      imageUrl: item.imageUrl ?? null,
    }))
  );

  // Deduct from available credit
  const newAvailableCredit = (availableCredit - logipickAmount).toFixed(2);
  await db
    .update(companiesTable)
    .set({ availableCredit: newAvailableCredit, updatedAt: new Date() })
    .where(eq(companiesTable.id, companyId));

  res.status(201).json(formatOrder(order));
});

router.get("/orders/monthly-statement", requireAuth, async (req, res) => {
  const companyId = req.sessionCompanyId!;
  const { month } = req.query as { month: string };

  if (!month) {
    res.status(400).json({ error: "month 파라미터가 필요합니다 (YYYY-MM)" });
    return;
  }

  const [year, monthNum] = month.split("-").map(Number);
  const start = new Date(year, monthNum - 1, 1);
  const end = new Date(year, monthNum, 0, 23, 59, 59);

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(eq(companiesTable.id, companyId))
    .limit(1);

  if (!company) {
    res.status(404).json({ error: "회사 정보를 찾을 수 없습니다" });
    return;
  }

  const orders = await db
    .select()
    .from(ordersTable)
    .where(
      and(
        eq(ordersTable.companyId, companyId),
        gte(ordersTable.createdAt, start),
        lte(ordersTable.createdAt, end)
      )
    )
    .orderBy(sql`${ordersTable.createdAt} ASC`);

  const activeOrders = orders.filter((o) => o.status !== "CANCELLED");
  const totalAmount = activeOrders.reduce((s, o) => s + parseFloat(o.logipickAmount), 0);
  const marginAmount = activeOrders.reduce(
    (s, o) => s + (parseFloat(o.logipickAmount) - parseFloat(o.totalAmount)),
    0
  );

  res.json({
    month,
    companyName: company.name,
    businessNumber: company.businessNumber,
    totalAmount,
    marginAmount,
    orders: activeOrders.map((o) => formatOrder(o)),
  });
});

router.get("/orders/:id", requireAuth, async (req, res) => {
  const id = parseInt(String(req.params.id));
  const companyId = req.sessionCompanyId!;

  const [order] = await db
    .select({ order: ordersTable, user: { id: usersTable.id, name: usersTable.name, email: usersTable.email } })
    .from(ordersTable)
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .where(and(eq(ordersTable.id, id), eq(ordersTable.companyId, companyId)))
    .limit(1);

  if (!order) {
    res.status(404).json({ error: "주문을 찾을 수 없습니다" });
    return;
  }

  const items = await db
    .select()
    .from(orderItemsTable)
    .where(eq(orderItemsTable.orderId, id));

  res.json({
    ...formatOrder(order.order, order.user ?? undefined),
    items: items.map((item) => ({
      id: item.id,
      productName: item.productName,
      optionInfo: item.optionInfo,
      quantity: item.quantity,
      source: item.source,
      originalUrl: item.originalUrl,
      originalPrice: parseFloat(item.originalPrice),
      logipickPrice: parseFloat(item.logipickPrice),
      imageUrl: item.imageUrl,
    })),
  });
});

router.patch("/orders/:id/status", requireAuth, async (req, res) => {
  const paramsParsed = UpdateOrderStatusParams.safeParse({ id: parseInt(String(req.params.id)) });
  const bodyParsed = UpdateOrderStatusBody.safeParse(req.body);

  if (!paramsParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }

  const { id } = paramsParsed.data;
  const { status } = bodyParsed.data;
  const companyId = req.sessionCompanyId!;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(and(eq(ordersTable.id, id), eq(ordersTable.companyId, companyId)))
    .limit(1);

  if (!order) {
    res.status(404).json({ error: "주문을 찾을 수 없습니다" });
    return;
  }

  // CANCELLED is terminal — block further transitions to avoid repeated credit restores.
  if (order.status === "CANCELLED") {
    res.status(400).json({ error: "이미 취소된 주문은 상태를 변경할 수 없습니다" });
    return;
  }

  // If cancelling, restore the credit
  if (status === "CANCELLED") {
    const [company] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.id, companyId))
      .limit(1);
    if (company) {
      const restored = (parseFloat(company.availableCredit) + parseFloat(order.logipickAmount)).toFixed(2);
      await db
        .update(companiesTable)
        .set({ availableCredit: restored, updatedAt: new Date() })
        .where(eq(companiesTable.id, companyId));
    }
  }

  const [updated] = await db
    .update(ordersTable)
    .set({ status: status as any, updatedAt: new Date() })
    .where(eq(ordersTable.id, id))
    .returning();

  res.json(formatOrder(updated));
});

export default router;
