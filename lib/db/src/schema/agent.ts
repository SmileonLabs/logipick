import {
  pgTable,
  serial,
  text,
  integer,
  numeric,
  timestamp,
  jsonb,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";
import { usersTable } from "./users";
import { ordersTable, type SourcePlatform } from "./orders";

// AI 구매 사원 제안 종류. 현재는 자율 재주문(REORDER)만, 추후 시나리오 확장 가능.
export const agentProposalTypeEnum = ["REORDER"] as const;
export type AgentProposalType = (typeof agentProposalTypeEnum)[number];

// 제안 상태. PROPOSED=제안됨(대기), APPROVED=승인→발주됨, DISMISSED=반려.
export const agentProposalStatusEnum = ["PROPOSED", "APPROVED", "DISMISSED"] as const;
export type AgentProposalStatus = (typeof agentProposalStatusEnum)[number];

// 재주문 제안 근거(결정론적 분석 수치 스냅샷). 표현(reasoning)과 분리.
export type AgentProposalMeta = {
  cadenceDays: number; // 평균 구매 주기(일)
  daysSinceLast: number; // 마지막 구매 후 경과일
  lastPurchaseAt: string; // ISO
  predictedRunoutAt: string; // ISO — 소진 예상일
  buys: number; // 과거 구매 횟수
  urgency: "OVERDUE" | "DUE_SOON";
};

// AI 구매 사원 제안. 자동 발주 없음 — 구매팀장이 승인해야 주문 생성.
// 단일 상품 단위(dedupeKey = originalUrl) — 같은 상품의 중복 PROPOSED 방지.
export const agentProposalsTable = pgTable("agent_proposals", {
  id: serial("id").primaryKey(),
  companyId: integer("company_id").notNull().references(() => companiesTable.id),
  type: text("type").$type<AgentProposalType>().notNull().default("REORDER"),
  status: text("status").$type<AgentProposalStatus>().notNull().default("PROPOSED"),
  dedupeKey: text("dedupe_key").notNull(),
  title: text("title").notNull(),
  reasoning: text("reasoning").notNull(),
  productName: text("product_name").notNull(),
  source: text("source").$type<SourcePlatform>().notNull(),
  originalUrl: text("original_url").notNull(),
  imageUrl: text("image_url"),
  quantity: integer("quantity").notNull(),
  // 단가(원가). 발주 시 order_items.originalPrice로 사용.
  unitPrice: numeric("unit_price", { precision: 15, scale: 2 }).notNull(),
  // 고객 결제 예상 총액(5% 마진 포함). 여신 영향 표시·정렬용.
  estimatedTotal: numeric("estimated_total", { precision: 15, scale: 2 }).notNull(),
  meta: jsonb("meta").$type<AgentProposalMeta>(),
  linkedOrderId: integer("linked_order_id").references(() => ordersTable.id),
  decidedByUserId: integer("decided_by_user_id").references(() => usersTable.id),
  decidedAt: timestamp("decided_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
}, (table) => [
  // 동일 상품(dedupeKey)의 PROPOSED 제안은 회사당 1건만 — 동시 run의 중복 삽입 방지.
  uniqueIndex("agent_proposals_pending_dedupe_idx")
    .on(table.companyId, table.dedupeKey)
    .where(sql`${table.status} = 'PROPOSED'`),
]);

export const insertAgentProposalSchema = createInsertSchema(agentProposalsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertAgentProposal = z.infer<typeof insertAgentProposalSchema>;
export type AgentProposal = typeof agentProposalsTable.$inferSelect;
