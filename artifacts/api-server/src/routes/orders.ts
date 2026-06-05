import { Router } from "express";
import { db, ordersTable, orderItemsTable, companiesTable, usersTable } from "@workspace/db";
import { eq, and, sql, gte, lte, inArray } from "drizzle-orm";
import { requireAuth, requireCompanyManager } from "../lib/session";
import { createOrderAtomic } from "../lib/order";
import { classifySpending } from "../lib/ai";
import { CreateOrderBody, UpdateOrderStatusBody, UpdateOrderStatusParams, ReviewOrderBody, ReviewOrderParams } from "@workspace/api-zod";

const router = Router();

function formatOrderItem(i: typeof orderItemsTable.$inferSelect) {
  return {
    id: i.id,
    productName: i.productName,
    quantity: i.quantity,
    originalPrice: parseFloat(i.originalPrice),
    logipickPrice: parseFloat(i.logipickPrice),
    source: i.source,
    originalUrl: i.originalUrl,
    imageUrl: i.imageUrl ?? undefined,
    optionInfo: i.optionInfo ?? undefined,
  };
}

function formatOrder(
  o: typeof ordersTable.$inferSelect,
  user?: { id: number; name: string; email: string },
  items: (typeof orderItemsTable.$inferSelect)[] = [],
) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    totalAmount: parseFloat(o.totalAmount),
    logipickAmount: parseFloat(o.logipickAmount),
    status: o.status,
    reviewStatus: o.reviewStatus,
    flagReason: o.flagReason,
    createdAt: o.createdAt.toISOString(),
    updatedAt: o.updatedAt.toISOString(),
    ...(user ? { user } : {}),
    items: items.map(formatOrderItem),
  };
}

router.get("/orders", requireAuth, async (req, res) => {
  const companyId = req.sessionCompanyId!;
  const { status, month } = req.query as { status?: string; month?: string };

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

  const orderIds = rows.map((r) => r.order.id);
  const allItems = orderIds.length > 0
    ? await db.select().from(orderItemsTable).where(inArray(orderItemsTable.orderId, orderIds))
    : [];

  const itemsByOrderId = new Map<number, (typeof orderItemsTable.$inferSelect)[]>();
  for (const item of allItems) {
    const list = itemsByOrderId.get(item.orderId) ?? [];
    list.push(item);
    itemsByOrderId.set(item.orderId, list);
  }

  res.json(rows.map((r) => formatOrder(r.order, r.user ?? undefined, itemsByOrderId.get(r.order.id) ?? [])));
});

router.post("/orders", requireAuth, async (req, res) => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "잘못된 주문 데이터입니다", details: parsed.error.flatten() });
    return;
  }

  const { items } = parsed.data;
  if (items.length === 0) {
    res.status(400).json({ error: "주문 항목이 없습니다" });
    return;
  }

  const userId = req.sessionUserId!;
  const companyId = req.sessionCompanyId!;

  // 주문에 사용자의 부서를 연결 (부서 예산 Burn Rate 분석용). 부서 미배정이면 null.
  const [orderUser] = await db
    .select({ departmentId: usersTable.departmentId })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);
  const departmentId = orderUser?.departmentId ?? null;

  const itemsWithNumbers = items.map((item) => ({
    ...item,
    originalPrice: item.originalPrice,
    quantity: item.quantity ?? 1,
  }));

  // 이상 지출 탐색: AI가 사내 소모품 부적합 항목을 판정 (fail-open — AI 오류 시 NORMAL).
  // 느린 LLM 호출이 트랜잭션 행 잠금을 점유하지 않도록 트랜잭션(createOrderAtomic) 밖에서 수행.
  const review = await classifySpending(
    itemsWithNumbers.map((item) => ({
      productName: item.productName,
      optionInfo: item.optionInfo ?? null,
      originalPrice: item.originalPrice,
    }))
  );

  try {
    // 여신 차감·주문 생성은 공유 헬퍼(createOrderAtomic)로 — 여신 로직 단일 소스.
    const order = await createOrderAtomic({
      userId,
      companyId,
      departmentId,
      items: itemsWithNumbers,
      reviewStatus: review.flagged ? "FLAGGED" : "NORMAL",
      flagReason: review.flagged ? review.reason : null,
    });

    res.status(201).json(formatOrder(order));
  } catch (e: any) {
    if (e && typeof e.httpStatus === "number") {
      res.status(e.httpStatus).json(e.body);
      return;
    }
    throw e;
  }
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

  try {
    const updated = await db.transaction(async (tx) => {
      // 주문 행 잠금(FOR UPDATE) → 동시 상태 변경 직렬화 (여신 중복 복원 방지).
      const [order] = await tx
        .select()
        .from(ordersTable)
        .where(and(eq(ordersTable.id, id), eq(ordersTable.companyId, companyId)))
        .limit(1)
        .for("update");

      if (!order) {
        throw { httpStatus: 404, body: { error: "주문을 찾을 수 없습니다" } };
      }

      // CANCELLED is terminal — block further transitions to avoid repeated credit restores.
      if (order.status === "CANCELLED") {
        throw { httpStatus: 400, body: { error: "이미 취소된 주문은 상태를 변경할 수 없습니다" } };
      }

      // 이상 지출 보류(FLAGGED) 주문은 검수 승인 전 진행 불가 (취소는 허용).
      if (order.reviewStatus === "FLAGGED" && status !== "CANCELLED") {
        throw {
          httpStatus: 400,
          body: { error: "이상 지출로 보류된 주문입니다. 구매팀장 검수 승인 후 진행할 수 있습니다." },
        };
      }

      // 취소 시 여신 복원 (상대 가산 — 잠금 + CANCELLED terminal 가드로 1회만 적용).
      if (status === "CANCELLED") {
        await tx
          .update(companiesTable)
          .set({
            availableCredit: sql`${companiesTable.availableCredit} + ${parseFloat(order.logipickAmount)}`,
            updatedAt: new Date(),
          })
          .where(eq(companiesTable.id, companyId));
      }

      const [u] = await tx
        .update(ordersTable)
        .set({ status: status as any, updatedAt: new Date() })
        .where(eq(ordersTable.id, id))
        .returning();
      return u;
    });

    res.json(formatOrder(updated));
  } catch (e: any) {
    if (e && typeof e.httpStatus === "number") {
      res.status(e.httpStatus).json(e.body);
      return;
    }
    throw e;
  }
});

// 이상 지출 보류 주문 검수 (구매팀장/관리자). 같은 회사 주문만.
router.post("/orders/:id/review", requireCompanyManager, async (req, res) => {
  const paramsParsed = ReviewOrderParams.safeParse({ id: parseInt(String(req.params.id)) });
  const bodyParsed = ReviewOrderBody.safeParse(req.body);

  if (!paramsParsed.success || !bodyParsed.success) {
    res.status(400).json({ error: "잘못된 요청입니다" });
    return;
  }

  const { id } = paramsParsed.data;
  const { decision } = bodyParsed.data;
  const companyId = req.sessionCompanyId!;

  try {
    const updated = await db.transaction(async (tx) => {
      // 주문 행 잠금(FOR UPDATE) → 동시 검수/취소 직렬화 (여신 중복 복원 방지).
      const [order] = await tx
        .select()
        .from(ordersTable)
        .where(and(eq(ordersTable.id, id), eq(ordersTable.companyId, companyId)))
        .limit(1)
        .for("update");

      if (!order) {
        throw { httpStatus: 404, body: { error: "주문을 찾을 수 없습니다" } };
      }

      // 이미 취소된 주문은 검수 불가 (여신 중복 복원 방지).
      if (order.status === "CANCELLED") {
        throw { httpStatus: 400, body: { error: "이미 취소된 주문은 검수할 수 없습니다" } };
      }

      if (order.reviewStatus !== "FLAGGED") {
        throw { httpStatus: 400, body: { error: "검수 대상(보류) 주문이 아닙니다" } };
      }

      if (decision === "APPROVE") {
        const [u] = await tx
          .update(ordersTable)
          .set({ reviewStatus: "APPROVED", updatedAt: new Date() })
          .where(eq(ordersTable.id, id))
          .returning();
        return u;
      }

      // REJECT → 주문 취소 + 여신 복원 (상대 가산 — 잠금 + 가드로 1회만).
      await tx
        .update(companiesTable)
        .set({
          availableCredit: sql`${companiesTable.availableCredit} + ${parseFloat(order.logipickAmount)}`,
          updatedAt: new Date(),
        })
        .where(eq(companiesTable.id, companyId));

      const [u] = await tx
        .update(ordersTable)
        .set({ status: "CANCELLED", updatedAt: new Date() })
        .where(eq(ordersTable.id, id))
        .returning();
      return u;
    });

    res.json(formatOrder(updated));
  } catch (e: any) {
    if (e && typeof e.httpStatus === "number") {
      res.status(e.httpStatus).json(e.body);
      return;
    }
    throw e;
  }
});

export default router;
