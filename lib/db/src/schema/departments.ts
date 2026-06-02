import { pgTable, serial, text, integer, numeric, timestamp, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { companiesTable } from "./companies";

// 회사 내 부서. 부서별 예산/Burn Rate 분석의 단위.
export const departmentsTable = pgTable(
  "departments",
  {
    id: serial("id").primaryKey(),
    companyId: integer("company_id").notNull().references(() => companiesTable.id),
    name: text("name").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique("departments_company_name_unique").on(t.companyId, t.name)]
);

// 부서 월별 예산 한도. period = 'YYYY-MM'. amount = 해당 월 한도(원).
export const departmentBudgetsTable = pgTable(
  "department_budgets",
  {
    id: serial("id").primaryKey(),
    departmentId: integer("department_id").notNull().references(() => departmentsTable.id),
    period: text("period").notNull(),
    amount: numeric("amount", { precision: 15, scale: 2 }).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (t) => [unique("department_budgets_dept_period_unique").on(t.departmentId, t.period)]
);

export const insertDepartmentSchema = createInsertSchema(departmentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export const insertDepartmentBudgetSchema = createInsertSchema(departmentBudgetsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertDepartment = z.infer<typeof insertDepartmentSchema>;
export type InsertDepartmentBudget = z.infer<typeof insertDepartmentBudgetSchema>;
export type Department = typeof departmentsTable.$inferSelect;
export type DepartmentBudget = typeof departmentBudgetsTable.$inferSelect;
