import { pgTable, serial, text, numeric, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  businessNumber: text("business_number").notNull().unique(),
  representativeName: text("representative_name").notNull(),
  contactEmail: text("contact_email").notNull(),
  creditLimit: numeric("credit_limit", { precision: 15, scale: 2 }).notNull().default("10000000"),
  availableCredit: numeric("available_credit", { precision: 15, scale: 2 }).notNull().default("10000000"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const insertCompanySchema = createInsertSchema(companiesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companiesTable.$inferSelect;
