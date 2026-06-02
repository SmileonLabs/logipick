import {
  db,
  ordersTable,
  orderItemsTable,
  companiesTable,
  type SourcePlatform,
  type OrderReviewStatus,
} from "@workspace/db";
import { eq, sql } from "drizzle-orm";
import {
  calculateLogipickPrice,
  calculateOrderLogipickTotal,
  calculateOrderOriginalTotal,
} from "./margin";
import { generateOrderNumber } from "./orderNumber";

export interface NewOrderItem {
  productName: string;
  optionInfo?: string | null;
  quantity?: number;
  source: SourcePlatform;
  originalUrl: string;
  originalPrice: number;
  imageUrl?: string | null;
}

export interface CreateOrderInput {
  userId: number;
  companyId: number;
  departmentId: number | null;
  items: NewOrderItem[];
  reviewStatus?: OrderReviewStatus;
  flagReason?: string | null;
}

export type Order = typeof ordersTable.$inferSelect;

/**
 * 주문 생성 + 여신 차감을 원자적 트랜잭션으로 수행하는 단일 진입점.
 * - 회사 행을 FOR UPDATE로 잠가 동시 주문 간 여신 확인·차감 직렬화(초과 지출 방지).
 * - 여신 증감은 상대 SQL(`availableCredit - amount`)로 lost-update 경쟁 제거.
 * - 여신 초과/회사 누락 시 `throw { httpStatus, body }` → 트랜잭션 롤백, 끝단 catch에서 응답.
 * POST /orders(임직원 신청)와 AI 구매 사원 제안 승인이 공유 — 여신 로직 단일 소스.
 */
export async function createOrderAtomic(input: CreateOrderInput): Promise<Order> {
  const { userId, companyId, departmentId } = input;
  const reviewStatus: OrderReviewStatus = input.reviewStatus ?? "NORMAL";
  const flagReason = input.flagReason ?? null;

  const items = input.items.map((item) => ({
    ...item,
    quantity: item.quantity ?? 1,
  }));

  const totalAmount = calculateOrderOriginalTotal(items);
  const logipickAmount = calculateOrderLogipickTotal(items);
  const orderNumber = generateOrderNumber();

  return db.transaction(async (tx) => {
    const [company] = await tx
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.id, companyId))
      .limit(1)
      .for("update");

    if (!company) {
      throw { httpStatus: 500, body: { error: "회사 정보를 찾을 수 없습니다" } };
    }

    const availableCredit = parseFloat(company.availableCredit);
    if (logipickAmount > availableCredit) {
      throw {
        httpStatus: 400,
        body: {
          error: "여신 한도 초과",
          message: `주문 금액(${logipickAmount.toLocaleString()}원)이 잔여 여신 한도(${availableCredit.toLocaleString()}원)를 초과합니다.`,
          availableCredit,
          requiredAmount: logipickAmount,
        },
      };
    }

    const [created] = await tx
      .insert(ordersTable)
      .values({
        orderNumber,
        userId,
        companyId,
        departmentId,
        totalAmount: totalAmount.toString(),
        logipickAmount: logipickAmount.toString(),
        status: "PENDING",
        reviewStatus,
        flagReason,
      })
      .returning();

    await tx.insert(orderItemsTable).values(
      items.map((item) => ({
        orderId: created.id,
        productName: item.productName,
        optionInfo: item.optionInfo ?? null,
        quantity: item.quantity,
        source: item.source,
        originalUrl: item.originalUrl,
        originalPrice: item.originalPrice.toString(),
        logipickPrice: calculateLogipickPrice(item.originalPrice).toString(),
        imageUrl: item.imageUrl ?? null,
      }))
    );

    await tx
      .update(companiesTable)
      .set({
        availableCredit: sql`${companiesTable.availableCredit} - ${logipickAmount}`,
        updatedAt: new Date(),
      })
      .where(eq(companiesTable.id, companyId));

    return created;
  });
}
