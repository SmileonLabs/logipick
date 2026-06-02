import { Router } from "express";
import {
  db,
  agentProposalsTable,
  ordersTable,
  orderItemsTable,
  usersTable,
  type AgentProposal,
} from "@workspace/db";
import { eq, and, ne, sql } from "drizzle-orm";
import { requireCompanyManager } from "../lib/session";
import { createOrderAtomic } from "../lib/order";
import { calculateLogipickPrice } from "../lib/margin";
import { phraseProcurementProposal } from "../lib/ai";
import {
  analyzeReorderCandidates,
  type ProductHistory,
  type PurchaseEvent,
} from "../lib/purchaseInsights";

const router = Router();

function formatProposal(p: AgentProposal) {
  return {
    id: p.id,
    companyId: p.companyId,
    type: p.type,
    status: p.status,
    title: p.title,
    reasoning: p.reasoning,
    productName: p.productName,
    source: p.source,
    originalUrl: p.originalUrl,
    imageUrl: p.imageUrl,
    quantity: p.quantity,
    unitPrice: parseFloat(p.unitPrice),
    estimatedTotal: parseFloat(p.estimatedTotal),
    meta: p.meta,
    linkedOrderId: p.linkedOrderId,
    decidedAt: p.decidedAt ? p.decidedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
  };
}

function formatOrder(o: typeof ordersTable.$inferSelect) {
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
  };
}

const PREDICT_DATE_FMT = new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric" });

// 제안 목록 (회사 스코프, PROPOSED 우선·최신순).
router.get("/agent/proposals", requireCompanyManager, async (req, res) => {
  const companyId = req.sessionCompanyId!;
  const rows = await db
    .select()
    .from(agentProposalsTable)
    .where(eq(agentProposalsTable.companyId, companyId))
    .orderBy(
      // PROPOSED를 먼저, 그다음 최신순.
      sql`CASE WHEN ${agentProposalsTable.status} = 'PROPOSED' THEN 0 ELSE 1 END`,
      sql`${agentProposalsTable.createdAt} DESC`
    );
  res.json(rows.map(formatProposal));
});

// 지금 점검: 회사 주문 이력 분석 → 재주문 후보 → (중복 제외) 제안 생성.
router.post("/agent/run", requireCompanyManager, async (req, res) => {
  const companyId = req.sessionCompanyId!;

  // 취소 제외 주문의 상품별 이력 수집.
  const rows = await db
    .select({
      originalUrl: orderItemsTable.originalUrl,
      productName: orderItemsTable.productName,
      source: orderItemsTable.source,
      imageUrl: orderItemsTable.imageUrl,
      quantity: orderItemsTable.quantity,
      originalPrice: orderItemsTable.originalPrice,
      createdAt: ordersTable.createdAt,
    })
    .from(orderItemsTable)
    .innerJoin(ordersTable, eq(orderItemsTable.orderId, ordersTable.id))
    .where(and(eq(ordersTable.companyId, companyId), ne(ordersTable.status, "CANCELLED")));

  // originalUrl 기준 그룹핑 (최신 상품명/이미지 사용).
  const byUrl = new Map<string, ProductHistory>();
  for (const r of rows) {
    if (!r.originalUrl) continue;
    let h = byUrl.get(r.originalUrl);
    if (!h) {
      h = {
        key: r.originalUrl,
        productName: r.productName,
        source: r.source,
        originalUrl: r.originalUrl,
        imageUrl: r.imageUrl,
        events: [],
      };
      byUrl.set(r.originalUrl, h);
    }
    const ev: PurchaseEvent = {
      date: r.createdAt,
      quantity: r.quantity,
      unitPrice: parseFloat(r.originalPrice),
    };
    h.events.push(ev);
    // 가장 최근 구매의 상품명/이미지를 대표로 갱신.
    if (r.createdAt.getTime() >= Math.max(...h.events.map((e) => e.date.getTime()))) {
      h.productName = r.productName;
      h.imageUrl = r.imageUrl;
    }
  }

  const candidates = analyzeReorderCandidates([...byUrl.values()], new Date());

  // 이미 대기 중(PROPOSED)인 제안의 dedupeKey는 건너뜀.
  const existing = await db
    .select({ dedupeKey: agentProposalsTable.dedupeKey })
    .from(agentProposalsTable)
    .where(
      and(
        eq(agentProposalsTable.companyId, companyId),
        eq(agentProposalsTable.status, "PROPOSED")
      )
    );
  const pendingKeys = new Set(existing.map((e) => e.dedupeKey));

  const created: AgentProposal[] = [];
  let skipped = 0;

  for (const c of candidates) {
    if (pendingKeys.has(c.key)) {
      skipped++;
      continue;
    }

    const estimatedTotal = calculateLogipickPrice(c.unitPrice) * c.recommendedQuantity;
    const predictedRunoutText = PREDICT_DATE_FMT.format(new Date(c.predictedRunoutAt));

    const reasoning = await phraseProcurementProposal({
      productName: c.productName,
      quantity: c.recommendedQuantity,
      cadenceDays: c.cadenceDays,
      daysSinceLast: c.daysSinceLast,
      predictedRunoutText,
      estimatedTotal,
      urgency: c.urgency,
    });

    // 동시 run 경쟁 방지: 부분 유니크 인덱스(회사+dedupeKey, status='PROPOSED')와
    // onConflictDoNothing 조합으로 중복 PROPOSED 삽입을 DB가 차단 → 삽입된 경우만 created.
    const [inserted] = await db
      .insert(agentProposalsTable)
      .values({
        companyId,
        type: "REORDER",
        status: "PROPOSED",
        dedupeKey: c.key,
        title: `${c.productName} 재주문 제안`,
        reasoning,
        productName: c.productName,
        source: c.source,
        originalUrl: c.originalUrl,
        imageUrl: c.imageUrl,
        quantity: c.recommendedQuantity,
        unitPrice: c.unitPrice.toString(),
        estimatedTotal: estimatedTotal.toString(),
        meta: {
          cadenceDays: c.cadenceDays,
          daysSinceLast: c.daysSinceLast,
          lastPurchaseAt: c.lastPurchaseAt,
          predictedRunoutAt: c.predictedRunoutAt,
          buys: c.buys,
          urgency: c.urgency,
        },
      })
      .onConflictDoNothing()
      .returning();
    if (!inserted) {
      skipped++;
      continue;
    }
    created.push(inserted);
    pendingKeys.add(c.key);
  }

  res.json({
    created: created.map(formatProposal),
    skipped,
    candidatesFound: candidates.length,
  });
});

// 제안 승인 → 즉시 발주 (createOrderAtomic으로 여신 차감). 승인자 부서로 주문 귀속.
router.post("/agent/proposals/:id/approve", requireCompanyManager, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "잘못된 제안 ID입니다" });
    return;
  }
  const companyId = req.sessionCompanyId!;
  const userId = req.sessionUserId!;

  // 동시 승인 방지: PROPOSED→APPROVED 조건부 UPDATE로 제안을 먼저 "선점".
  // 0 rows면 다른 요청이 이미 처리 중이거나 처리됨 → 400 (이중 발주·이중 여신차감 방지).
  const [claimed] = await db
    .update(agentProposalsTable)
    .set({
      status: "APPROVED",
      decidedByUserId: userId,
      decidedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(agentProposalsTable.id, id),
        eq(agentProposalsTable.companyId, companyId),
        eq(agentProposalsTable.status, "PROPOSED")
      )
    )
    .returning();

  if (!claimed) {
    // 존재 여부로 404/400 구분.
    const [exists] = await db
      .select({ id: agentProposalsTable.id })
      .from(agentProposalsTable)
      .where(and(eq(agentProposalsTable.id, id), eq(agentProposalsTable.companyId, companyId)))
      .limit(1);
    if (!exists) {
      res.status(404).json({ error: "제안을 찾을 수 없습니다" });
      return;
    }
    res.status(400).json({ error: "이미 처리된 제안입니다" });
    return;
  }

  // 승인자 부서로 주문 귀속 (부서 예산 분석 연동).
  const [approver] = await db
    .select({ departmentId: usersTable.departmentId })
    .from(usersTable)
    .where(eq(usersTable.id, userId))
    .limit(1);

  // 발주 단계. 주문 생성 자체가 실패한 경우에만 선점 복원(PROPOSED).
  // 주문이 이미 만들어진 뒤의 오류는 절대 복원하지 않음 — 이중 발주·이중 여신차감 방지.
  let order: typeof ordersTable.$inferSelect;
  try {
    order = await createOrderAtomic({
      userId,
      companyId,
      departmentId: approver?.departmentId ?? null,
      items: [
        {
          productName: claimed.productName,
          quantity: claimed.quantity,
          source: claimed.source,
          originalUrl: claimed.originalUrl,
          originalPrice: parseFloat(claimed.unitPrice),
          imageUrl: claimed.imageUrl,
        },
      ],
      reviewStatus: "NORMAL",
    });
  } catch (e: any) {
    // 주문 미생성 → 선점 복원하여 제안을 다시 처리 가능 상태로.
    await db
      .update(agentProposalsTable)
      .set({ status: "PROPOSED", decidedByUserId: null, decidedAt: null, updatedAt: new Date() })
      .where(eq(agentProposalsTable.id, id));
    if (e && typeof e.httpStatus === "number") {
      res.status(e.httpStatus).json(e.body);
      return;
    }
    throw e;
  }

  // 주문 생성됨 — 제안에 연결만 기록(이 단계 실패해도 복원하지 않음: 주문은 이미 유효).
  const [updated] = await db
    .update(agentProposalsTable)
    .set({ linkedOrderId: order.id, updatedAt: new Date() })
    .where(eq(agentProposalsTable.id, id))
    .returning();

  res.status(201).json({ proposal: formatProposal(updated), order: formatOrder(order) });
});

// 제안 반려.
router.post("/agent/proposals/:id/dismiss", requireCompanyManager, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) {
    res.status(400).json({ error: "잘못된 제안 ID입니다" });
    return;
  }
  const companyId = req.sessionCompanyId!;
  const userId = req.sessionUserId!;

  const [updated] = await db
    .update(agentProposalsTable)
    .set({
      status: "DISMISSED",
      decidedByUserId: userId,
      decidedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(agentProposalsTable.id, id),
        eq(agentProposalsTable.companyId, companyId),
        eq(agentProposalsTable.status, "PROPOSED")
      )
    )
    .returning();

  if (!updated) {
    res.status(404).json({ error: "처리할 제안을 찾을 수 없습니다" });
    return;
  }

  res.json(formatProposal(updated));
});

export default router;
