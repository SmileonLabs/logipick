import { db } from "./index";
import { companiesTable, usersTable, ordersTable, orderItemsTable } from "./schema";
import { eq, and, like, inArray } from "drizzle-orm";

/**
 * AI 구매 사원(자율 재주문) 데모용 반복구매 이력 시드.
 * 회사의 임직원 계정으로 소모품 3종을 월간격으로 3~4회 구매한 COMPLETED 주문을 생성해
 * 재주문 분석 엔진이 주기(cadence)를 산출할 수 있게 함.
 * 멱등: order_number가 'AGNT-%'인 데모 주문을 먼저 삭제 후 재삽입.
 * 데모 이력이므로 여신(availableCredit)은 차감하지 않음(과거 정산 완료 가정).
 */
const MARGIN = 0.05;
const logipick = (p: number) => Math.ceil(p * (1 + MARGIN));

// 마지막 구매 후 경과일이 주기(약 30일)의 80%를 넘도록 last를 과거로 둠 → DUE_SOON/OVERDUE.
const DEMO_PRODUCTS: Array<{
  productName: string;
  source: "COUPANG" | "NAVER";
  originalUrl: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  // 오늘로부터 며칠 전에 구매했는지 (오름차순 = 과거→최근)
  daysAgo: number[];
}> = [
  {
    productName: "맥심 모카골드 마일드 커피믹스 12g 100개입",
    source: "COUPANG",
    originalUrl: "https://www.coupang.com/vp/products/agnt-coffee-mix",
    imageUrl: "",
    unitPrice: 14900,
    quantity: 3,
    daysAgo: [126, 94, 63, 32], // 약 31~32일 주기, 마지막 32일 전 → OVERDUE
  },
  {
    productName: "삼성전자 A4 복사용지 80g 2500매 (5권)",
    source: "COUPANG",
    originalUrl: "https://www.coupang.com/vp/products/agnt-a4-paper",
    imageUrl: "",
    unitPrice: 23900,
    quantity: 2,
    daysAgo: [120, 90, 60, 28], // 약 30일 주기, 마지막 28일 전 → DUE_SOON
  },
  {
    productName: "크리넥스 디럭스 3겹 화장지 30m 30롤",
    source: "NAVER",
    originalUrl: "https://smartstore.naver.com/agnt/products/tissue",
    imageUrl: "",
    unitPrice: 18500,
    quantity: 2,
    daysAgo: [115, 86, 57], // 약 29일 주기, 마지막 57일 전 → OVERDUE
  },
];

async function main() {
  const companyName = process.argv[2] ?? "테크노솔루션";

  const [company] = await db
    .select()
    .from(companiesTable)
    .where(like(companiesTable.name, `%${companyName}%`))
    .limit(1);

  if (!company) {
    throw new Error(`회사를 찾을 수 없습니다: ${companyName}`);
  }

  // 데모 이력은 임직원(EMPLOYEE) 계정으로 귀속, 없으면 회사 첫 사용자.
  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.companyId, company.id));
  const seedUser = users.find((u) => u.role === "EMPLOYEE") ?? users[0];
  if (!seedUser) {
    throw new Error(`회사에 사용자가 없습니다: ${company.name}`);
  }

  // 기존 데모 주문 삭제 (멱등).
  const oldOrders = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(and(eq(ordersTable.companyId, company.id), like(ordersTable.orderNumber, "AGNT-%")));
  if (oldOrders.length > 0) {
    const ids = oldOrders.map((o) => o.id);
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, ids));
    await db.delete(ordersTable).where(inArray(ordersTable.id, ids));
    console.log(`기존 데모 주문 ${ids.length}건 삭제`);
  }

  const now = Date.now();
  let seq = 0;
  let orderCount = 0;

  for (const p of DEMO_PRODUCTS) {
    for (const daysAgo of p.daysAgo) {
      seq++;
      const createdAt = new Date(now - daysAgo * 86_400_000);
      const orderNumber = `AGNT-${createdAt.getFullYear()}${String(createdAt.getMonth() + 1).padStart(2, "0")}${String(createdAt.getDate()).padStart(2, "0")}-${seq}`;
      const totalAmount = p.unitPrice * p.quantity;
      const logipickAmount = logipick(p.unitPrice) * p.quantity;

      const [order] = await db
        .insert(ordersTable)
        .values({
          orderNumber,
          userId: seedUser.id,
          companyId: company.id,
          departmentId: seedUser.departmentId ?? null,
          totalAmount: totalAmount.toString(),
          logipickAmount: logipickAmount.toString(),
          status: "COMPLETED",
          reviewStatus: "NORMAL",
          createdAt,
          updatedAt: createdAt,
        })
        .returning();

      await db.insert(orderItemsTable).values({
        orderId: order.id,
        productName: p.productName,
        quantity: p.quantity,
        source: p.source,
        originalUrl: p.originalUrl,
        originalPrice: p.unitPrice.toString(),
        logipickPrice: logipick(p.unitPrice).toString(),
        imageUrl: p.imageUrl || null,
      });
      orderCount++;
    }
  }

  console.log(
    `✅ ${company.name} (user ${seedUser.email}) 데모 반복구매 이력 ${orderCount}건 생성 (상품 ${DEMO_PRODUCTS.length}종)`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
