import { pgTable, serial, text, integer, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";
import { companiesTable } from "./companies";

export const orderStatusEnum = ["PENDING", "PURCHASING", "SHIPPING", "COMPLETED", "CANCELLED"] as const;
export type OrderStatus = (typeof orderStatusEnum)[number];

export const sourcePlatformEnum = ["COUPANG", "NAVER"] as const;
export type SourcePlatform = (typeof sourcePlatformEnum)[number];

export const ordersTable = pgTable("orders", {
  id: serial("id").primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  userId: integer("user_id").notNull().references(() => usersTable.id),
  companyId: integer("company_id").notNull().references(() => companiesTable.id),
  totalAmount: numeric("total_amount", { precision: 15, scale: 2 }).notNull(),
  logipickAmount: numeric("logipick_amount", { precision: 15, scale: 2 }).notNull(),
  status: text("status").$type<OrderStatus>().notNull().default("PENDING"),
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
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertOrderSchema = createInsertSchema(ordersTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertOrderItemSchema = createInsertSchema(orderItemsTable).omit({ id: true, createdAt: true });
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
export type Order = typeof ordersTable.$inferSelect;
export type OrderItem = typeof orderItemsTable.$inferSelect;
