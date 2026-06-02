import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { companiesTable } from "./companies";
import { departmentsTable } from "./departments";

export const orderStatusEnum = ["PENDING", "PURCHASING", "SHIPPING", "COMPLETED", "CANCELLED"] as const;
export type OrderStatus = (typeof orderStatusEnum)[number];

export const sourcePlatformEnum = ["COUPANG", "NAVER"] as const;
export type SourcePlatform = (typeof sourcePlatformEnum)[number];

// 이상 지출 검수 상태. NORMAL=정상, FLAGGED=AI가 사내 소모품 부적합 의심으로 보류, APPROVED=구매팀장 승인 완료.
export const orderReviewStatusEnum = ["NORMAL", "FLAGGED", "APPROVED"] as const;
export type OrderReviewStatus = (typeof orderReviewStatusEnum)[number];

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  companyId: integer("company_id").notNull().references(() => companiesTable.id),
  departmentId: integer("department_id").references(() => departmentsTable.id),
  totalAmount: numeric("total_amount", { precision: 15, scale: 2 }).notNull(),
  logipickAmount: numeric("logipick_amount", { precision: 15, scale: 2 }).notNull(),
  status: text("status").$type<OrderStatus>().notNull().default("PENDING"),
  reviewStatus: text("review_status").$type<OrderReviewStatus>().notNull().default("NORMAL"),
  flagReason: text("flag_reason"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const orderItemsTable = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id").notNull().references(() => ordersTable.id),
  productName: text("product_name").notNull(),
  optionInfo: text("option_info"),
  quantity: integer("quantity").notNull().default(1),
  source: text("source").$type<SourcePlatform>().notNull(),
  originalUrl: text("original_url").notNull(),
  originalPrice: numeric("original_price", { precision: 15, scale: 2 }).notNull(),
  logipickPrice: numeric("logipick_price", { precision: 15, scale: 2 }).notNull(),
  imageUrl: text("image_url"),
  // 주문 연동 소싱(운영자가 같은 상품을 더 싼 공급처에서 찾은 실제 원가/공급처 스냅샷).
  // 고객 가격(logipickPrice)·여신·주문 상태와 무관 — 로지픽 마진 개선용 내부 기록. nullable.
  sourcedCost: numeric("sourced_cost", { precision: 15, scale: 2 }),
  sourcedUrl: text("sourced_url"),
  sourcedTitle: text("sourced_title"),
  sourcedMall: text("sourced_mall"),
  sourcedAt: timestamp("sourced_at"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOrderItemSchema = createInsertSchema(orderItemsTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type Order = typeof ordersTable.$inferSelect;
export type OrderItem = typeof orderItemsTable.$inferSelect;
