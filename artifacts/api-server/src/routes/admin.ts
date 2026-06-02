import { Router } from "express";
import {
  db,
  ordersTable,
  orderItemsTable,
  companiesTable,
  usersTable,
  categoriesTable,
  productsTable,
  eventsTable,
} from "@workspace/db";
import { eq, and, ne, sql, asc } from "drizzle-orm";
import { requireSuperAdmin } from "../lib/session";
import { calculateLogipickPrice } from "../lib/margin";
import {
  UpdateOrderStatusBody,
  UpdateOrderStatusParams,
  AdminCreateProductBody,
  AdminUpdateProductBody,
  AdminCreateCategoryBody,
  AdminUpdateCategoryBody,
  AdminCreateEventBody,
  AdminUpdateEventBody,
} from "@workspace/api-zod";
import type { ProductSource } from "@workspace/db";

const router = Router();

function serializeAdminProduct(p: typeof productsTable.$inferSelect, categoryName?: string | null, categorySlug?: string | null) {
  const price = parseFloat(p.price);
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    categoryId: p.categoryId,
    categoryName: categoryName ?? null,
    categorySlug: categorySlug ?? null,
    brand: p.brand,
    price,
    logipickPrice: calculateLogipickPrice(price),
    imageUrl: p.imageUrl,
    images: p.images ?? [],
    options: p.options ?? [],
    specs: p.specs ?? [],
    source: p.source,
    externalUrl: p.externalUrl,
    rating: parseFloat(p.rating),
    reviewCount: p.reviewCount,
    discountRate: p.discountRate,
    isFeatured: p.isFeatured,
    isNew: p.isNew,
    isActive: p.isActive,
  };
}

async function categoryExists(id: number): Promise<boolean> {
  const [row] = await db
    .select({ id: categoriesTable.id })
    .from(categoriesTable)
    .where(eq(categoriesTable.id, id))
    .limit(1);
  return !!row;
}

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

// ── Catalog: Products ──
router.get("/admin/catalog/products", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select({
      product: productsTable,
      categoryName: categoriesTable.name,
      categorySlug: categoriesTable.slug,
    })
    .from(productsTable)
    .leftJoin(categoriesTable, eq(productsTable.categoryId, categoriesTable.id))
    .orderBy(sql`${productsTable.createdAt} DESC`);

  res.json(rows.map((r) => serializeAdminProduct(r.product, r.categoryName, r.categorySlug)));
});

router.post("/admin/catalog/products", requireSuperAdmin, async (req, res) => {
  const parsed = AdminCreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 입력입니다" });
    return;
  }
  const d = parsed.data;
  if (!(await categoryExists(d.categoryId))) {
    res.status(400).json({ error: "존재하지 않는 카테고리입니다" });
    return;
  }
  const [created] = await db
    .insert(productsTable)
    .values({
      name: d.name,
      description: d.description ?? null,
      categoryId: d.categoryId,
      brand: d.brand ?? null,
      price: d.price.toString(),
      imageUrl: d.imageUrl,
      source: d.source as ProductSource,
      externalUrl: d.externalUrl,
      rating: (d.rating ?? 0).toString(),
      reviewCount: d.reviewCount ?? 0,
      discountRate: d.discountRate ?? 0,
      isFeatured: d.isFeatured ?? false,
      isNew: d.isNew ?? false,
      isActive: d.isActive ?? true,
    })
    .returning();
  res.status(201).json(serializeAdminProduct(created));
});

router.patch("/admin/catalog/products/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = AdminUpdateProductBody.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }
  const d = parsed.data;
  if (!(await categoryExists(d.categoryId))) {
    res.status(400).json({ error: "존재하지 않는 카테고리입니다" });
    return;
  }
  const [updated] = await db
    .update(productsTable)
    .set({
      name: d.name,
      description: d.description ?? null,
      categoryId: d.categoryId,
      brand: d.brand ?? null,
      price: d.price.toString(),
      imageUrl: d.imageUrl,
      source: d.source as ProductSource,
      externalUrl: d.externalUrl,
      rating: (d.rating ?? 0).toString(),
      reviewCount: d.reviewCount ?? 0,
      discountRate: d.discountRate ?? 0,
      isFeatured: d.isFeatured ?? false,
      isNew: d.isNew ?? false,
      isActive: d.isActive ?? true,
      updatedAt: new Date(),
    })
    .where(eq(productsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "상품을 찾을 수 없습니다" });
    return;
  }
  res.json(serializeAdminProduct(updated));
});

router.delete("/admin/catalog/products/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(404).json({ error: "상품을 찾을 수 없습니다" });
    return;
  }
  const [deleted] = await db.delete(productsTable).where(eq(productsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "상품을 찾을 수 없습니다" });
    return;
  }
  res.status(204).end();
});

// ── Catalog: Categories ──
router.get("/admin/catalog/categories", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      slug: categoriesTable.slug,
      icon: categoriesTable.icon,
      sortOrder: categoriesTable.sortOrder,
      productCount: sql<number>`count(${productsTable.id})::int`,
    })
    .from(categoriesTable)
    .leftJoin(productsTable, eq(productsTable.categoryId, categoriesTable.id))
    .groupBy(categoriesTable.id)
    .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.id));
  res.json(rows);
});

router.post("/admin/catalog/categories", requireSuperAdmin, async (req, res) => {
  const parsed = AdminCreateCategoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 입력입니다" });
    return;
  }
  const d = parsed.data;
  const existing = await db.select({ id: categoriesTable.id }).from(categoriesTable).where(eq(categoriesTable.slug, d.slug)).limit(1);
  if (existing.length > 0) {
    res.status(400).json({ error: "이미 사용 중인 슬러그입니다" });
    return;
  }
  const [created] = await db
    .insert(categoriesTable)
    .values({ name: d.name, slug: d.slug, icon: d.icon ?? null, sortOrder: d.sortOrder ?? 0 })
    .returning();
  res.status(201).json({ ...created, productCount: 0 });
});

router.patch("/admin/catalog/categories/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = AdminUpdateCategoryBody.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }
  const d = parsed.data;
  const conflict = await db
    .select({ id: categoriesTable.id })
    .from(categoriesTable)
    .where(and(eq(categoriesTable.slug, d.slug), ne(categoriesTable.id, id)))
    .limit(1);
  if (conflict.length > 0) {
    res.status(400).json({ error: "이미 사용 중인 슬러그입니다" });
    return;
  }
  const [updated] = await db
    .update(categoriesTable)
    .set({ name: d.name, slug: d.slug, icon: d.icon ?? null, sortOrder: d.sortOrder ?? 0 })
    .where(eq(categoriesTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "카테고리를 찾을 수 없습니다" });
    return;
  }
  const [{ productCount }] = await db
    .select({ productCount: sql<number>`count(*)::int` })
    .from(productsTable)
    .where(eq(productsTable.categoryId, id));
  res.json({ ...updated, productCount });
});

router.delete("/admin/catalog/categories/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(404).json({ error: "카테고리를 찾을 수 없습니다" });
    return;
  }
  const [{ productCount }] = await db
    .select({ productCount: sql<number>`count(*)::int` })
    .from(productsTable)
    .where(eq(productsTable.categoryId, id));
  if (productCount > 0) {
    res.status(400).json({ error: "상품이 남아있어 카테고리를 삭제할 수 없습니다" });
    return;
  }
  const [deleted] = await db.delete(categoriesTable).where(eq(categoriesTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "카테고리를 찾을 수 없습니다" });
    return;
  }
  res.status(204).end();
});

// ── Catalog: Events ──
router.get("/admin/catalog/events", requireSuperAdmin, async (_req, res) => {
  const rows = await db
    .select()
    .from(eventsTable)
    .orderBy(asc(eventsTable.sortOrder), asc(eventsTable.id));
  res.json(rows);
});

router.post("/admin/catalog/events", requireSuperAdmin, async (req, res) => {
  const parsed = AdminCreateEventBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 입력입니다" });
    return;
  }
  const d = parsed.data;
  const [created] = await db
    .insert(eventsTable)
    .values({
      title: d.title,
      subtitle: d.subtitle ?? null,
      imageUrl: d.imageUrl ?? null,
      bgColor: d.bgColor ?? "#03C75A",
      linkUrl: d.linkUrl ?? null,
      sortOrder: d.sortOrder ?? 0,
      isActive: d.isActive ?? true,
    })
    .returning();
  res.status(201).json(created);
});

router.patch("/admin/catalog/events/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const parsed = AdminUpdateEventBody.safeParse(req.body);
  if (!Number.isInteger(id) || !parsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }
  const d = parsed.data;
  const [updated] = await db
    .update(eventsTable)
    .set({
      title: d.title,
      subtitle: d.subtitle ?? null,
      imageUrl: d.imageUrl ?? null,
      bgColor: d.bgColor ?? "#03C75A",
      linkUrl: d.linkUrl ?? null,
      sortOrder: d.sortOrder ?? 0,
      isActive: d.isActive ?? true,
    })
    .where(eq(eventsTable.id, id))
    .returning();
  if (!updated) {
    res.status(404).json({ error: "이벤트를 찾을 수 없습니다" });
    return;
  }
  res.json(updated);
});

router.delete("/admin/catalog/events/:id", requireSuperAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(404).json({ error: "이벤트를 찾을 수 없습니다" });
    return;
  }
  const [deleted] = await db.delete(eventsTable).where(eq(eventsTable.id, id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "이벤트를 찾을 수 없습니다" });
    return;
  }
  res.status(204).end();
});

export default router;
