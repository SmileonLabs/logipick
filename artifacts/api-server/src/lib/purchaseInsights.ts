import type { SourcePlatform } from "@workspace/db";

// 한 상품(originalUrl 기준)의 구매 이벤트.
export interface PurchaseEvent {
  date: Date;
  quantity: number;
  unitPrice: number;
}

// 한 상품의 구매 이력(이벤트 묶음).
export interface ProductHistory {
  key: string; // originalUrl
  productName: string;
  source: SourcePlatform;
  originalUrl: string;
  imageUrl: string | null;
  events: PurchaseEvent[];
}

// 재주문 후보(결정론적 분석 결과).
export interface ReorderCandidate {
  key: string;
  productName: string;
  source: SourcePlatform;
  originalUrl: string;
  imageUrl: string | null;
  buys: number;
  cadenceDays: number;
  lastPurchaseAt: string; // ISO
  daysSinceLast: number;
  predictedRunoutAt: string; // ISO
  recommendedQuantity: number;
  unitPrice: number;
  urgency: "OVERDUE" | "DUE_SOON";
}

const DAY_MS = 86_400_000;
export const DUE_THRESHOLD = 0.8; // 주기의 80% 경과 시 재주문 대상
export const MIN_BUYS = 2; // 주기 산출에 최소 2회 구매 필요

export interface AnalyzeOpts {
  dueThreshold?: number;
  minBuys?: number;
}

/**
 * 회사의 상품별 구매 이력을 받아 "곧 소진될" 재주문 후보를 결정론적으로 산출.
 * - 주기(cadence) = 연속 구매 간 평균 간격(일). ≥2회 구매 필요.
 * - 마지막 구매 후 경과일 ≥ 주기 × dueThreshold 이면 후보.
 * - urgency: 경과일 ≥ 주기면 OVERDUE(이미 소진 예상 지남), 아니면 DUE_SOON.
 * - 추천 수량 = 과거 평균 수량 반올림(≥1). 단가 = 마지막 구매 단가.
 * AI는 결의서 표현만 담당 — 모든 수치는 여기서 결정론적으로 계산.
 */
export function analyzeReorderCandidates(
  histories: ProductHistory[],
  now: Date = new Date(),
  opts: AnalyzeOpts = {},
): ReorderCandidate[] {
  const dueThreshold = opts.dueThreshold ?? DUE_THRESHOLD;
  const minBuys = opts.minBuys ?? MIN_BUYS;

  const candidates: ReorderCandidate[] = [];

  for (const h of histories) {
    const events = [...h.events].sort((a, b) => a.date.getTime() - b.date.getTime());
    const buys = events.length;
    if (buys < minBuys) continue;

    let gapSum = 0;
    for (let i = 1; i < events.length; i++) {
      gapSum += (events[i].date.getTime() - events[i - 1].date.getTime()) / DAY_MS;
    }
    const cadenceDays = Math.round(gapSum / (events.length - 1));
    if (!(cadenceDays > 0)) continue;

    const last = events[events.length - 1];
    const daysSinceLast = Math.floor((now.getTime() - last.date.getTime()) / DAY_MS);
    if (daysSinceLast < cadenceDays * dueThreshold) continue;

    const predictedRunout = new Date(last.date.getTime() + cadenceDays * DAY_MS);
    const avgQty = events.reduce((s, e) => s + e.quantity, 0) / buys;
    const recommendedQuantity = Math.max(1, Math.round(avgQty));

    candidates.push({
      key: h.key,
      productName: h.productName,
      source: h.source,
      originalUrl: h.originalUrl,
      imageUrl: h.imageUrl,
      buys,
      cadenceDays,
      lastPurchaseAt: last.date.toISOString(),
      daysSinceLast,
      predictedRunoutAt: predictedRunout.toISOString(),
      recommendedQuantity,
      unitPrice: last.unitPrice,
      urgency: daysSinceLast >= cadenceDays ? "OVERDUE" : "DUE_SOON",
    });
  }

  // 긴급한(주기 대비 더 많이 경과한) 순으로 정렬.
  candidates.sort((a, b) => b.daysSinceLast / b.cadenceDays - a.daysSinceLast / a.cadenceDays);
  return candidates;
}
