import { Router } from "express";
import { db, ordersTable, orderItemsTable, companiesTable, usersTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireSuperAdmin } from "../lib/session";
import { UpdateOrderStatusBody, UpdateOrderStatusParams } from "@workspace/api-zod";

const router = Router();

function formatAdminOrder(
  o: typeof ordersTable.$inferSelect,
  company?: { id: number; name: string } | null,
  user?: { id: number; name: string; email: string } | null
) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    totalAmount: parseFloat(o.totalAmount),
    logipickAmount: parseFloat(o.logipickAmount),
    status: o.status,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    company: company ? { id: company.id, name: company.name } : null,
    user: user ? { id: user.id, name: user.name, email: user.email } : null,
  };
}

router.get("/admin/stats", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select({ status: ordersTable.status, count: sql<number>`count(*)::int` })
    .from(ordersTable)
    .groupBy(ordersTable.status);

  const counts: Record<string, number> = {
    PENDING: 0,
    PURCHASING: 0,
    SHIPPING: 0,
    COMPLETED: 0,
    CANCELLED: 0,
  };
  for (const r of rows) counts[r.status] = r.count;

  const [{ totalCompanies }] = await db
    .select({ totalCompanies: sql<number>`count(*)::int` })
    .from(companiesTable);

  const totalOrders = Object.values(counts).reduce((a, b) => a + b, 0);

  res.json({
    totalOrders,
    totalCompanies,
    pendingCount: counts.PENDING,
    purchasingCount: counts.PURCHASING,
    shippingCount: counts.SHIPPING,
    completedCount: counts.COMPLETED,
    cancelledCount: counts.CANCELLED,
  });
});

router.get("/admin/companies", requireSuperAdmin, async (_req, res) => {
  const companies = await db
    .select()
    .from(companiesTable)
    .orderBy(sql`${companiesTable.name} ASC`);

  res.json(
    companies.map((c) => ({
      id: c.id,
      name: c.name,
      businessNumber: c.businessNumber,
      representativeName: c.representativeName,
      contactEmail: c.contactEmail,
      creditLimit: parseFloat(c.creditLimit),
      availableCredit: parseFloat(c.availableCredit),
    }))
  );
});

router.get("/admin/orders", requireSuperAdmin, async (req, res) => {
  const { status, companyId } = req.query as { status?: string; companyId?: string };

  const conditions = [];
  if (status) conditions.push(eq(ordersTable.status, status as any));
  if (companyId) conditions.push(eq(ordersTable.companyId, parseInt(companyId)));

  const rows = await db
    .select({
      order: ordersTable,
      company: { id: companiesTable.id, name: companiesTable.name },
      user: { id: usersTable.id, name: usersTable.name, email: usersTable.email },
    })
    .from(ordersTable)
    .leftJoin(companiesTable, eq(ordersTable.companyId, companiesTable.id))
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(sql`${ordersTable.createdAt} DESC`);

  res.json(rows.map((r) => formatAdminOrder(r.order, r.company, r.user)));
});

router.get("/admin/orders/:id", requireSuperAdmin, async (req, res) => {
  const id = parseInt(String(req.params.id));

  const [row] = await db
    .select({
      order: ordersTable,
      company: companiesTable,
      user: { id: usersTable.id, name: usersTable.name, email: usersTable.email },
    })
    .from(ordersTable)
    .leftJoin(companiesTable, eq(ordersTable.companyId, companiesTable.id))
    .leftJoin(usersTable, eq(ordersTable.userId, usersTable.id))
    .where(eq(ordersTable.id, id))
    .limit(1);

  if (!row) {
    res.status(404).json({ error: "주문을 찾을 수 없습니다" });
    return;
  }

  const items = await db
    .select()
    .from(orderItemsTable)
    .where(eq(orderItemsTable.orderId, id));

  res.json({
    ...formatAdminOrder(row.order, row.company, row.user),
    companyDetail: row.company
      ? {
          id: row.company.id,
          name: row.company.name,
          businessNumber: row.company.businessNumber,
          representativeName: row.company.representativeName,
          contactEmail: row.company.contactEmail,
          creditLimit: parseFloat(row.company.creditLimit),
          availableCredit: parseFloat(row.company.availableCredit),
        }
      : null,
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

router.patch("/admin/orders/:id/status", requireSuperAdmin, async (req, res) => {
  const paramsParsed = UpdateOrderStatusParams.safeParse({ id: parseInt(String(req.params.id)) });
  const bodyParsed = UpdateOrderStatusBody.safeParse(req.body);

  if (!paramsParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }

  const { id } = paramsParsed.data;
  const { status } = bodyParsed.data;

  const [order] = await db
    .select()
    .from(ordersTable)
    .where(eq(ordersTable.id, id))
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

  // If cancelling, restore the company's credit
  if (status === "CANCELLED") {
    const [company] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.id, order.companyId))
      .limit(1);
    if (company) {
      const restored = (
        parseFloat(company.availableCredit) + parseFloat(order.logipickAmount)
      ).toFixed(2);
      await db
        .update(companiesTable)
        .set({ availableCredit: restored, updatedAt: new Date() })
        .where(eq(companiesTable.id, order.companyId));
    }
  }

  const [updated] = await db
    .update(ordersTable)
    .set({ status: status as any, updatedAt: new Date() })
    .where(eq(ordersTable.id, id))
    .returning();

  res.json(formatAdminOrder(updated));
});

export default router;
