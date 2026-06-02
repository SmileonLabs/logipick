import OpenAI from "openai";
import { logger } from "./logger";

const apiKey = process.env["OPENAI_API_KEY"];

export const aiEnabled = !!apiKey;

const client = apiKey ? new OpenAI({ apiKey }) : null;

// 사용자 본인 OpenAI 키를 직접 사용하므로 실제 OpenAI 모델명을 사용.
// 분류는 고빈도·저비용이 중요 → gpt-4o-mini.
const CLASSIFY_MODEL = "gpt-4o-mini";

export interface SpendingClassifyItem {
  productName: string;
  optionInfo?: string | null;
  originalPrice: number;
}

export interface SpendingReview {
  flagged: boolean;
  reason: string | null;
}

const SYSTEM_PROMPT = `당신은 한국 기업의 구매팀 지출 검수 담당자입니다.
임직원이 신청한 상품이 "사내 소모품/업무용 비품"으로 적합한지 판단하세요.

[적합 예시] 사무용품(펜·노트·복사용지), 사무기기·소모품(토너·잉크), 청소·위생용품, 사무실 간식·음료·커피, 회의실 비품, 사무용 가구, 업무용 전자기기(키보드·마우스·모니터·노트북), 포장·배송 자재, 안전·보건 용품.

[부적합(이상 지출) 예시] 고가의 개인 취미용품, 게임기·게임 타이틀, 명품·사치품, 주류·담배, 개인 화장품·향수, 보석·시계, 성인용품, 개인 의류·신발, 여행·레저 용품, 업무와 무관한 고가 가전(예: 대형 안마의자, 고급 와인셀러), 명백히 개인 소비로 보이는 항목.

판단 시 상품명과 가격(원)을 함께 고려하세요. 애매하면 적합(false)으로 두되, 명백히 업무와 무관하거나 사치성·개인소비성이 강하면 부적합으로 표시하세요.

반드시 아래 JSON 형식으로만 답하세요:
{"flaggedItems":[{"name":"<상품명>","reason":"<왜 부적합한지 한 문장>"}]}
부적합 항목이 없으면 {"flaggedItems":[]} 를 반환하세요.`;

/**
 * 주문 항목들을 LLM으로 분류해 사내 소모품 부적합(이상 지출) 여부를 판정.
 * Fail-open: AI 비활성/오류 시 NORMAL(flagged=false) 반환 — 주문 흐름을 막지 않음.
 */
export async function classifySpending(
  items: SpendingClassifyItem[]
): Promise<SpendingReview> {
  if (!client || items.length === 0) {
    return { flagged: false, reason: null };
  }

  const itemLines = items
    .map((it, i) => {
      const opt = it.optionInfo ? ` (옵션: ${it.optionInfo})` : "";
      return `${i + 1}. ${it.productName}${opt} — ${Math.round(it.originalPrice).toLocaleString("ko-KR")}원`;
    })
    .join("\n");

  try {
    const resp = await client.chat.completions.create({
      model: CLASSIFY_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `다음 신청 상품들을 검수하세요:\n${itemLines}` },
      ],
    });

    const raw = resp.choices[0]?.message?.content;
    if (!raw) return { flagged: false, reason: null };

    const parsed = JSON.parse(raw) as {
      flaggedItems?: Array<{ name?: unknown; reason?: unknown }>;
    };
    const flaggedItems = Array.isArray(parsed.flaggedItems) ? parsed.flaggedItems : [];

    const cleaned = flaggedItems
      .map((f) => ({
        name: typeof f.name === "string" ? f.name.trim().slice(0, 120) : "",
        reason: typeof f.reason === "string" ? f.reason.trim().slice(0, 300) : "",
      }))
      .filter((f) => f.name && f.reason);

    if (cleaned.length === 0) {
      return { flagged: false, reason: null };
    }

    const reason = cleaned.map((f) => `${f.name}: ${f.reason}`).join("\n");
    return { flagged: true, reason: reason.slice(0, 1500) };
  } catch (err) {
    logger.error({ err }, "이상 지출 분류 실패 (fail-open: 주문 통과)");
    return { flagged: false, reason: null };
  }
}

const BUDGET_SYSTEM_PROMPT = `당신은 한국 기업의 재무 분석 어시스턴트입니다.
주어진 부서의 예산 소진 분석 수치를 바탕으로, 구매팀장이 한눈에 이해할 수 있는 자연스러운 제안 문장을 **한 문장(최대 90자)** 으로 작성하세요.
- 숫자는 분석 수치를 그대로 사용하고 새로운 수치를 지어내지 마세요.
- 위험(EXCEEDED/AT_RISK)이면 권고 한도 조정을 부드럽게 제안하고, 안정(ON_TRACK)이면 안심시키는 톤으로.
- 군더더기 없이 핵심만. 마크다운/이모지 금지.
반드시 아래 JSON으로만 답하세요: {"suggestion":"<한 문장>"}`;

export interface BudgetSuggestionInput {
  departmentName: string;
  status: "NO_BUDGET" | "ON_TRACK" | "AT_RISK" | "EXCEEDED";
  budgetAmount: number | null;
  currentMonthSpend: number;
  projectedMonthlySpend: number;
  daysUntilExhaustion: number | null;
  recommendedLimit: number | null;
}

function fallbackSuggestion(i: BudgetSuggestionInput): string {
  const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
  switch (i.status) {
    case "EXCEEDED":
      return `${i.departmentName}이(가) 이번 달 예산을 이미 초과했습니다. 한도를 ${
        i.recommendedLimit ? won(i.recommendedLimit) : "재검토"
      }(으)로 조정을 검토하세요.`;
    case "AT_RISK":
      return `현재 속도면 ${
        i.daysUntilExhaustion != null ? `약 ${i.daysUntilExhaustion}일 후` : "이번 달 안에"
      } 예산이 소진됩니다. 한도를 ${i.recommendedLimit ? won(i.recommendedLimit) : "상향"}(으)로 조정을 검토하세요.`;
    case "NO_BUDGET":
      return `${i.departmentName}에 예산이 설정되어 있지 않습니다. 예상 소비액 ${won(
        i.projectedMonthlySpend
      )} 기준으로 한도 설정을 권장합니다.`;
    default:
      return `${i.departmentName}의 소비 속도는 예산 내에서 안정적입니다.`;
  }
}

const ALT_SYSTEM_PROMPT = `당신은 한국 기업 구매 카탈로그의 상품 추천 엔진입니다.
사용자가 보고 있는 "기준 상품"과 동일 분류의 "후보 상품 목록"이 주어집니다.
기준 상품을 **대체할 수 있는**(같은 용도·기능, 더 저렴하거나 동급 가치) 후보를 유사도가 높은 순으로 최대 3개 고르세요.
- 반드시 후보 목록에 있는 id만 사용하세요. 목록에 없는 상품을 지어내지 마세요.
- 용도가 전혀 다른 상품(대체 불가)은 제외하세요. 적합한 대체재가 없으면 빈 배열을 반환하세요.
- reason은 왜 대체재로 적합한지 한국어 한 문장(최대 60자). 가격 비교가 있으면 자연스럽게 언급.
- 마크다운/이모지 금지.
반드시 아래 JSON으로만 답하세요: {"alternatives":[{"id":<상품id>,"reason":"<한 문장>"}]}`;

export interface AltCandidate {
  id: number;
  name: string;
  brand: string | null;
  price: number;
}

export interface AltTarget {
  name: string;
  brand: string | null;
  price: number;
  categoryName: string | null;
}

export interface AltPick {
  id: number;
  reason: string;
}

/**
 * 기준 상품과 동일 분류 후보 목록을 받아 대체 가능한 상품을 유사도 순으로 선별(+사유).
 * Fail-open: AI 비활성/오류/파싱 실패 시 빈 배열 반환 → 라우트가 결정론적 폴백 사용.
 */
export async function recommendAlternatives(
  target: AltTarget,
  candidates: AltCandidate[],
): Promise<AltPick[]> {
  if (!client || candidates.length === 0) return [];

  const candidateLines = candidates
    .map((c) => {
      const brand = c.brand ? `[${c.brand}] ` : "";
      return `- id:${c.id} ${brand}${c.name} — ${Math.round(c.price).toLocaleString("ko-KR")}원`;
    })
    .join("\n");

  const targetLine = `${target.brand ? `[${target.brand}] ` : ""}${target.name} — ${Math.round(
    target.price,
  ).toLocaleString("ko-KR")}원 (분류: ${target.categoryName ?? "미분류"})`;

  try {
    const resp = await client.chat.completions.create({
      model: CLASSIFY_MODEL,
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: ALT_SYSTEM_PROMPT },
        { role: "user", content: `기준 상품:\n${targetLine}\n\n후보 상품 목록:\n${candidateLines}` },
      ],
    });

    const raw = resp.choices[0]?.message?.content;
    if (!raw) return [];

    const parsed = JSON.parse(raw) as {
      alternatives?: Array<{ id?: unknown; reason?: unknown }>;
    };
    const list = Array.isArray(parsed.alternatives) ? parsed.alternatives : [];
    const validIds = new Set(candidates.map((c) => c.id));

    const seen = new Set<number>();
    const picks: AltPick[] = [];
    for (const a of list) {
      const id = typeof a.id === "number" ? a.id : Number(a.id);
      if (!Number.isInteger(id) || !validIds.has(id) || seen.has(id)) continue;
      seen.add(id);
      const reason = typeof a.reason === "string" ? a.reason.trim().slice(0, 120) : "";
      picks.push({ id, reason: reason || "같은 분류의 대체 후보입니다." });
      if (picks.length >= 3) break;
    }
    return picks;
  } catch (err) {
    logger.error({ err }, "대체 상품 추천 실패 (fail-open: 결정론적 폴백)");
    return [];
  }
}

/**
 * 결정론적으로 계산된 Burn Rate 수치를 받아 사람이 읽는 제안 문장만 LLM으로 표현.
 * Fail-open: AI 비활성/오류 시 템플릿 문장으로 폴백 (수치는 항상 결정론적).
 */
export async function phraseBudgetSuggestion(i: BudgetSuggestionInput): Promise<string> {
  if (!client) return fallbackSuggestion(i);

  try {
    const resp = await client.chat.completions.create({
      model: CLASSIFY_MODEL,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: BUDGET_SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            부서: i.departmentName,
            상태: i.status,
            이번달예산: i.budgetAmount,
            이번달소비: Math.round(i.currentMonthSpend),
            예상월소비: Math.round(i.projectedMonthlySpend),
            소진까지남은일수: i.daysUntilExhaustion,
            추천한도: i.recommendedLimit,
          }),
        },
      ],
    });
    const raw = resp.choices[0]?.message?.content;
    if (!raw) return fallbackSuggestion(i);
    const parsed = JSON.parse(raw) as { suggestion?: unknown };
    const s = typeof parsed.suggestion === "string" ? parsed.suggestion.trim() : "";
    return s ? s.slice(0, 200) : fallbackSuggestion(i);
  } catch (err) {
    logger.error({ err }, "예산 제안 문장 생성 실패 (fail-open: 템플릿 사용)");
    return fallbackSuggestion(i);
  }
}

const PROCUREMENT_SYSTEM_PROMPT = `당신은 한국 기업 구매팀의 눈치 빠른 1년차 구매 담당 사원입니다.
회사가 반복 구매해 온 소모품의 재고가 곧 소진될 것으로 보여, 구매팀장님께 재주문을 건의하는 "결의서" 문장을 작성합니다.
주어진 분석 수치(구매 주기·마지막 구매 후 경과일·소진 예상일·추천 수량·예상 금액)를 근거로, 정중하고 간결하게 **2~3문장(최대 200자)**으로 작성하세요.
- 숫자는 주어진 값만 사용하고 새 수치를 지어내지 마세요.
- "팀장님" 호칭으로 시작하고, 마지막은 승인을 요청하는 톤으로 마무리하세요.
- 자율 발주가 아니라 "승인하시면 발주하겠다"는 제안임을 분명히 하세요.
- 마크다운/이모지 금지.
반드시 아래 JSON으로만 답하세요: {"reasoning":"<결의서 문장>"}`;

export interface ProcurementProposalInput {
  productName: string;
  quantity: number;
  cadenceDays: number;
  daysSinceLast: number;
  predictedRunoutText: string;
  estimatedTotal: number;
  urgency: "OVERDUE" | "DUE_SOON";
}

function fallbackProcurement(i: ProcurementProposalInput): string {
  const won = `${Math.round(i.estimatedTotal).toLocaleString("ko-KR")}원`;
  const head =
    i.urgency === "OVERDUE"
      ? `팀장님, ${i.productName} 재고가 ${i.predictedRunoutText}경 소진될 것으로 예상되어 이미 재주문 시점이 지났습니다.`
      : `팀장님, ${i.productName} 재고가 ${i.predictedRunoutText}경 소진될 것으로 예상됩니다.`;
  return `${head} 평소 약 ${i.cadenceDays}일 주기로 구매해 오셨고 마지막 구매 후 ${i.daysSinceLast}일이 지났습니다. ${i.quantity}개(예상 ${won})를 준비해 두었으니, 승인해 주시면 잔여 여신 한도 내에서 즉시 후불로 발주하겠습니다.`;
}

/**
 * 결정론적으로 산출된 재주문 분석 수치를 받아 사람이 읽는 "결의서" 문장만 LLM으로 표현.
 * Fail-open: AI 비활성/오류 시 템플릿 문장으로 폴백 (수치는 항상 결정론적).
 */
export async function phraseProcurementProposal(i: ProcurementProposalInput): Promise<string> {
  if (!client) return fallbackProcurement(i);

  try {
    const resp = await client.chat.completions.create({
      model: CLASSIFY_MODEL,
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: PROCUREMENT_SYSTEM_PROMPT },
        {
          role: "user",
          content: JSON.stringify({
            상품명: i.productName,
            추천수량: i.quantity,
            구매주기일: i.cadenceDays,
            마지막구매후경과일: i.daysSinceLast,
            소진예상일: i.predictedRunoutText,
            예상금액: Math.round(i.estimatedTotal),
            긴급도: i.urgency,
          }),
        },
      ],
    });
    const raw = resp.choices[0]?.message?.content;
    if (!raw) return fallbackProcurement(i);
    const parsed = JSON.parse(raw) as { reasoning?: unknown };
    const s = typeof parsed.reasoning === "string" ? parsed.reasoning.trim() : "";
    return s ? s.slice(0, 400) : fallbackProcurement(i);
  } catch (err) {
    logger.error({ err }, "재주문 결의서 생성 실패 (fail-open: 템플릿 사용)");
    return fallbackProcurement(i);
  }
}
