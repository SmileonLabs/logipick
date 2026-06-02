import { pgTable, serial, text, integer, numeric, timestamp, jsonb } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { productsTable } from "./catalog";
import { usersTable } from "./users";

// 네이버 쇼핑 검색 결과 1건(정규화). price=최저가(lprice, 원).
export type NaverShoppingItem = {
  title: string;
  price: number;
  mallName: string;
  link: string;
  image: string;
  brand: string;
  maker: string;
};

// 소싱 기록: 키워드별 네이버 쇼핑 최저가 스냅샷 + 자사 카탈로그가와의 스프레드.
// 자동 발주는 없음 — 운영자가 수동으로 검색·저장하는 반자동 소싱 리서치 기록.
export const sourcingRecordsTable = pgTable("sourcing_records", {
  id: serial("id").primaryKey(),
  productId: integer("product_id").references(() => productsTable.id),
  keyword: text("keyword").notNull(),
  catalogPrice: numeric("catalog_price", { precision: 15, scale: 2 }),
  lowestPrice: numeric("lowest_price", { precision: 15, scale: 2 }).notNull(),
  lowestTitle: text("lowest_title"),
  lowestMall: text("lowest_mall"),
  lowestLink: text("lowest_link"),
  spread: numeric("spread", { precision: 15, scale: 2 }),
  spreadRate: numeric("spread_rate", { precision: 6, scale: 2 }),
  resultCount: integer("result_count").notNull().default(0),
  results: jsonb("results").$type<NaverShoppingItem[]>().notNull().default(sql`'[]'::jsonb`),
  createdByUserId: integer("created_by_user_id").references(() => usersTable.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertSourcingRecordSchema = createInsertSchema(sourcingRecordsTable).omit({
  id: true,
  createdAt: true,
});
export type InsertSourcingRecord = z.infer<typeof insertSourcingRecordSchema>;
export type SourcingRecord = typeof sourcingRecordsTable.$inferSelect;
