import { afterAll, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";

// AI 표현(phraseProcurementProposal 등)은 OpenAI 호출이라 모킹. 분석 수치는 결정론적이므로 영향 없음.
vi.mock("../lib/ai", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/ai")>();
  return {
    ...actual,
    phraseProcurementProposal: vi.fn(async () => "테스트 결의서 문장"),
  };
});

import request from "supertest";
import {
  db,
  companiesTable,
  usersTable,
  ordersTable,
  orderItemsTable,
  agentProposalsTable,
} from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import app from "../app";
import { calculateLogipickPrice } from "../lib/margin";

// logipick 자체 서명 세션 쿠키: base64url(payload).HMAC-SHA256(payload).
function sessionCookie(userId: number, companyId: number): string {
  const payload = Buffer.from(JSON.stringify({ userId, companyId })).toString("base64url");
  const sig = createHmac("sha256", process.env.SESSION_SECRET as string).update(payload).digest("base64url");
  return `logipick_session=${payload}.${sig}`;
}

const createdCompanyIds: number[] = [];
const createdUserIds: number[] = [];
const createdOrderIds: number[] = [];
const createdProposalIds: number[] = [];

let seq = 0;
function uniq(): string {
  seq += 1;
  return `${Date.now()}-${seq}-${Math.floor(Math.random() * 1_000_000)}`;
}

// 회사 + ADMIN(requireCompanyManager 통과) 사용자.
async function setupCompany(availableCredit: number): Promise<{
  companyId: number;
  userId: number;
  cookie: string;
}> {
  const [company] = await db
    .insert(companiesTable)
    .values({
      name: "구매사원테스트 주식회사",
      businessNumber: `AG-${uniq()}`,
      representativeName: "테스터",
      contactEmail: `agent-${uniq()}@example.com`,
      creditLimit: availableCredit.toFixed(2),
      availableCredit: availableCredit.toFixed(2),
    })
    .returning();
  createdCompanyIds.push(company.id);

  const [user] = await db
    .insert(usersTable)
    .values({
      companyId: company.id,
      name: "구매팀장",
      email: `agent-admin-${uniq()}@example.com`,
      passwordHash: "x",
      role: "ADMIN",
    })
    .returning();
  createdUserIds.push(user.id);

  return { companyId: company.id, userId: user.id, cookie: sessionCookie(user.id, company.id) };
}

// PROPOSED 제안을 직접 시드한다(POST /agent/run 을 거치지 않음).
async function seedProposal(opts: {
  companyId: number;
  unitPrice: number;
  quantity: number;
}): Promise<number> {
  const estimatedTotal = calculateLogipickPrice(opts.unitPrice) * opts.quantity;
  const [p] = await db
    .insert(agentProposalsTable)
    .values({
      companyId: opts.companyId,
      type: "REORDER",
      status: "PROPOSED",
      dedupeKey: `https://shopping.naver.com/agent-${uniq()}`,
      title: "사무실 생수 2L 재주문 제안",
      reasoning: "테스트 결의서",
      productName: "사무실 생수 2L",
      source: "NAVER",
      originalUrl: `https://shopping.naver.com/agent-${uniq()}`,
      imageUrl: null,
      quantity: opts.quantity,
      unitPrice: opts.unitPrice.toFixed(2),
      estimatedTotal: estimatedTotal.toFixed(2),
      meta: {
        cadenceDays: 30,
        daysSinceLast: 28,
        lastPurchaseAt: new Date().toISOString(),
        predictedRunoutAt: new Date().toISOString(),
        buys: 3,
        urgency: "DUE_SOON",
      },
    })
    .returning();
  createdProposalIds.push(p.id);
  return p.id;
}

async function getCredit(companyId: number): Promise<number> {
  const [c] = await db.select().from(companiesTable).where(eq(companiesTable.id, companyId));
  return parseFloat(c.availableCredit);
}

async function getProposalStatus(id: number): Promise<string> {
  const [p] = await db.select().from(agentProposalsTable).where(eq(agentProposalsTable.id, id));
  return p.status;
}

afterAll(async () => {
  if (createdProposalIds.length > 0)
    await db.delete(agentProposalsTable).where(inArray(agentProposalsTable.id, createdProposalIds));
  if (createdOrderIds.length > 0) {
    await db.delete(orderItemsTable).where(inArray(orderItemsTable.orderId, createdOrderIds));
    await db.delete(ordersTable).where(inArray(ordersTable.id, createdOrderIds));
  }
  if (createdUserIds.length > 0) await db.delete(usersTable).where(inArray(usersTable.id, createdUserIds));
  if (createdCompanyIds.length > 0)
    await db.delete(companiesTable).where(inArray(companiesTable.id, createdCompanyIds));
});

describe("POST /agent/proposals/:id/approve — 승인 발주 + 여신 차감", () => {
  it("승인 시 새 주문이 생성되고 여신이 고객가만큼 정확히 1회 차감된다", async () => {
    const { companyId, cookie } = await setupCompany(1_000_000);
    // unitPrice 10000 × 1.05 = 10500, 수량 2 → 21000 차감.
    const proposalId = await seedProposal({ companyId, unitPrice: 10000, quantity: 2 });

    const res = await request(app)
      .post(`/api/agent/proposals/${proposalId}/approve`)
      .set("Cookie", cookie)
      .send({});

    expect(res.status).toBe(201);
    createdOrderIds.push(res.body.order.id);
    expect(res.body.order.logipickAmount).toBe(21000);
    expect(res.body.proposal.status).toBe("APPROVED");
    expect(res.body.proposal.linkedOrderId).toBe(res.body.order.id);
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);
  });

  it("동일 제안을 동시에 2번 승인하면 1건만 201(발주·차감 1회), 나머지는 400", async () => {
    const { companyId, cookie } = await setupCompany(1_000_000);
    const proposalId = await seedProposal({ companyId, unitPrice: 10000, quantity: 2 });

    const fire = () =>
      request(app).post(`/api/agent/proposals/${proposalId}/approve`).set("Cookie", cookie).send({});

    const [a, b] = await Promise.all([fire(), fire()]);
    for (const r of [a, b]) {
      if (r.status === 201) createdOrderIds.push(r.body.order.id);
    }
    const statuses = [a.status, b.status].sort();

    // PROPOSED→APPROVED 조건부 UPDATE 선점으로 정확히 1건만 발주.
    expect(statuses).toEqual([201, 400]);
    // 차감은 1건분(21000)만 — 이중 발주·이중 차감 없음.
    expect(await getCredit(companyId)).toBe(1_000_000 - 21000);
    expect(await getProposalStatus(proposalId)).toBe("APPROVED");
  });

  it("여신 초과로 발주 실패하면 제안 선점이 복원되고(PROPOSED) 여신은 불변", async () => {
    // logipick 21000 필요한데 여신 5000 → 발주 실패.
    const { companyId, cookie } = await setupCompany(5000);
    const proposalId = await seedProposal({ companyId, unitPrice: 10000, quantity: 2 });

    const res = await request(app)
      .post(`/api/agent/proposals/${proposalId}/approve`)
      .set("Cookie", cookie)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toBe("여신 한도 초과");
    // 발주 실패 → 선점 복원으로 다시 처리 가능 상태.
    expect(await getProposalStatus(proposalId)).toBe("PROPOSED");
    expect(await getCredit(companyId)).toBe(5000);
  });
});
