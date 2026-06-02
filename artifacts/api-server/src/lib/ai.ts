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
