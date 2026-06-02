import { pgTable, serial, text, integer, numeric, boolean, timestamp, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const productSourceEnum = ["COUPANG", "NAVER"] as const;
export type ProductSource = (typeof productSourceEnum)[number];

// 구매 옵션(수량/용량 변형). label=옵션명, price=옵션 실제 가격(원).
export type ProductOption = { label: string; price: number };

// 필수 표기 정보(상품상세 스펙 표). label=항목명, value=내용.
export type ProductSpec = { label: string; value: string };

export const categoriesTable = pgTable("categories", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  icon: text("icon"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  categoryId: integer("category_id").notNull().references(() => categoriesTable.id),
  brand: text("brand"),
  price: numeric("price", { precision: 15, scale: 2 }).notNull(),
  imageUrl: text("image_url").notNull(),
  images: text("images").array().notNull().default(sql`'{}'::text[]`),
  options: jsonb("options").$type<ProductOption[]>().notNull().default(sql`'[]'::jsonb`),
  specs: jsonb("specs").$type<ProductSpec[]>().notNull().default(sql`'[]'::jsonb`),
  source: text("source").$type<ProductSource>().notNull(),
  externalUrl: text("external_url").notNull().unique(),
  rating: numeric("rating", { precision: 2, scale: 1 }).notNull().default("0"),
  reviewCount: integer("review_count").notNull().default(0),
  discountRate: integer("discount_rate").notNull().default(0),
  isFeatured: boolean("is_featured").notNull().default(false),
  isNew: boolean("is_new").notNull().default(false),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const eventsTable = pgTable("events", {
  id: serial("id").primaryKey(),
  title: text("title").notNull(),
  subtitle: text("subtitle"),
  imageUrl: text("image_url"),
  bgColor: text("bg_color").notNull().default("#03C75A"),
  linkUrl: text("link_url"),
  sortOrder: integer("sort_order").notNull().default(0),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCategorySchema = createInsertSchema(categoriesTable).omit({ id: true, createdAt: true });
export const insertProductSchema = createInsertSchema(productsTable).omit({ id: true, createdAt: true, updatedAt: true });
export const insertEventSchema = createInsertSchema(eventsTable).omit({ id: true, createdAt: true });

export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type InsertEvent = z.infer<typeof insertEventSchema>;
export type Category = typeof categoriesTable.$inferSelect;
export type Product = typeof productsTable.$inferSelect;
export type EventBanner = typeof eventsTable.$inferSelect;
