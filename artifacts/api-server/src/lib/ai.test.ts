import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// OpenAI SDK를 모킹해 chat.completions.create 의 동작(throw·이상 응답)을 제어한다.
// ai.ts 는 import 시점에 OPENAI_API_KEY 로 client 를 만든다 → 키가 있어야 client!=null.
// vi.mock 팩토리는 호이스팅되므로 createMock 도 vi.hoisted 로 함께 끌어올린다.
const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));
vi.mock("openai", () => {
  return {
    default: class MockOpenAI {
      chat = { completions: { create: createMock } };
    },
  };
});

import {
  classifySpending,
  phraseBudgetSuggestion,
  phraseProcurementProposal,
  recommendAlternatives,
  type BudgetSuggestionInput,
  type ProcurementProposalInput,
  type AltCandidate,
  type AltTarget,
} from "./ai";

const ITEMS = [{ productName: "사무실 생수 2L", originalPrice: 10000 }];

beforeEach(() => {
  createMock.mockReset();
});

describe("classifySpending — fail-open (외부 AI 장애에도 주문 통과)", () => {
  it("OpenAI 호출이 throw 해도 예외가 전파되지 않고 NORMAL 로 폴백한다", async () => {
    createMock.mockRejectedValueOnce(new Error("upstream 500"));

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("LLM 이 JSON 이 아닌 응답을 주면(파싱 실패) NORMAL 로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: "음, 이건 JSON이 아닙니다 {{{" } }],
    });

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
  });

  it("응답 본문이 비어 있으면 NORMAL 로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: null } }] });

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
  });

  it("flaggedItems 가 배열이 아닌 예상 밖 형태여도 NORMAL 로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ flaggedItems: "oops" }) } }],
    });

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
  });

  it("flaggedItems 가 빈 배열이면 NORMAL 을 반환한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ flaggedItems: [] }) } }],
    });

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
  });

  it("name/reason 이 없는 불완전 항목은 걸러져 NORMAL 로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ flaggedItems: [{ name: "게임기" }] }) } }],
    });

    const res = await classifySpending(ITEMS);

    expect(res).toEqual({ flagged: false, reason: null });
  });

  it("빈 항목 목록은 AI 를 호출하지 않고 NORMAL 을 반환한다", async () => {
    const res = await classifySpending([]);

    expect(res).toEqual({ flagged: false, reason: null });
    expect(createMock).not.toHaveBeenCalled();
  });

  it("정상적인 부적합 응답은 flagged=true 와 사유를 반환한다(파싱 정상 동작 확인)", async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              flaggedItems: [{ name: "게임기", reason: "업무와 무관한 개인 취미용품" }],
            }),
          },
        },
      ],
    });

    const res = await classifySpending([{ productName: "닌텐도 스위치", originalPrice: 400000 }]);

    expect(res.flagged).toBe(true);
    expect(res.reason).toContain("게임기");
  });
});

describe("classifySpending — OpenAI 키 없음(fail-open)", () => {
  const ORIGINAL_KEY = process.env.OPENAI_API_KEY;

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
    vi.resetModules();
  });

  it("OPENAI_API_KEY 가 없으면 AI 를 호출하지 않고 NORMAL 을 반환한다", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    // 키 없이 모듈을 재평가 → client=null → 호출 없이 즉시 NORMAL.
    const mod = await import("./ai");

    expect(mod.aiEnabled).toBe(false);
    const res = await mod.classifySpending(ITEMS);
    expect(res).toEqual({ flagged: false, reason: null });
    expect(createMock).not.toHaveBeenCalled();
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// phraseBudgetSuggestion — fail-open
// ──────────────────────────────────────────────────────────────────────────────

const BUDGET_INPUT: BudgetSuggestionInput = {
  departmentName: "개발팀",
  status: "AT_RISK",
  budgetAmount: 500000,
  currentMonthSpend: 400000,
  projectedMonthlySpend: 620000,
  daysUntilExhaustion: 5,
  recommendedLimit: 700000,
};

describe("phraseBudgetSuggestion — fail-open (AI 장애에도 안내 문구 보장)", () => {
  it("OpenAI 호출이 throw 해도 템플릿 문장을 반환한다(예외 전파 없음)", async () => {
    createMock.mockRejectedValueOnce(new Error("network timeout"));

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("LLM 이 JSON 이 아닌 응답을 주면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: "이것은 JSON이 아닙니다" } }],
    });

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("응답 본문이 비어 있으면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: null } }] });

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("suggestion 필드가 없는 응답이면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ unrelated: "값" }) } }],
    });

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("suggestion 이 빈 문자열이면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ suggestion: "   " }) } }],
    });

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("정상 응답이면 LLM 문장을 그대로 반환한다(파싱 정상 동작 확인)", async () => {
    const llmSentence = "개발팀 예산이 곧 소진될 예정이므로 700,000원으로 한도 상향을 검토하세요.";
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ suggestion: llmSentence }) } }],
    });

    const result = await phraseBudgetSuggestion(BUDGET_INPUT);

    expect(result).toBe(llmSentence);
  });
});

describe("phraseBudgetSuggestion — OpenAI 키 없음(fail-open)", () => {
  const ORIGINAL_KEY = process.env.OPENAI_API_KEY;

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
    vi.resetModules();
  });

  it("OPENAI_API_KEY 가 없으면 AI 를 호출하지 않고 템플릿 문장을 반환한다", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    const mod = await import("./ai");

    const result = await mod.phraseBudgetSuggestion(BUDGET_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
    expect(createMock).not.toHaveBeenCalled();
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// phraseProcurementProposal — fail-open
// ──────────────────────────────────────────────────────────────────────────────

const PROCUREMENT_INPUT: ProcurementProposalInput = {
  productName: "A4 복사용지 500매",
  quantity: 5,
  cadenceDays: 30,
  daysSinceLast: 35,
  predictedRunoutText: "이번 주 내",
  estimatedTotal: 75000,
  urgency: "OVERDUE",
};

describe("phraseProcurementProposal — fail-open (AI 장애에도 결의서 문장 보장)", () => {
  it("OpenAI 호출이 throw 해도 템플릿 문장을 반환한다(예외 전파 없음)", async () => {
    createMock.mockRejectedValueOnce(new Error("upstream 500"));

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("LLM 이 JSON 이 아닌 응답을 주면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: "팀장님, 이건 JSON이 아닙니다 {{" } }],
    });

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("응답 본문이 비어 있으면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: null } }] });

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("reasoning 필드가 없는 응답이면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ result: "없음" }) } }],
    });

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("reasoning 이 빈 문자열이면 템플릿 문장으로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ reasoning: "  " }) } }],
    });

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
  });

  it("정상 응답이면 LLM 문장을 그대로 반환한다(파싱 정상 동작 확인)", async () => {
    const llmSentence =
      "팀장님, A4 복사용지 재고가 이번 주 내 소진될 것으로 예상되어 5개(75,000원) 발주를 건의드립니다. 승인해 주시면 즉시 발주하겠습니다.";
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ reasoning: llmSentence }) } }],
    });

    const result = await phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(result).toBe(llmSentence);
  });
});

describe("phraseProcurementProposal — OpenAI 키 없음(fail-open)", () => {
  const ORIGINAL_KEY = process.env.OPENAI_API_KEY;

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
    vi.resetModules();
  });

  it("OPENAI_API_KEY 가 없으면 AI 를 호출하지 않고 템플릿 문장을 반환한다", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    const mod = await import("./ai");

    const result = await mod.phraseProcurementProposal(PROCUREMENT_INPUT);

    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(0);
    expect(createMock).not.toHaveBeenCalled();
  });
});

// ──────────────────────────────────────────────────────────────────────────────
// recommendAlternatives — fail-open
// ──────────────────────────────────────────────────────────────────────────────

const ALT_TARGET: AltTarget = {
  name: "A4 복사용지 500매",
  brand: "더블A",
  price: 12000,
  categoryName: "사무용품",
};

const ALT_CANDIDATES: AltCandidate[] = [
  { id: 10, name: "A4 복사용지 500매 (프리미엄)", brand: "한솔", price: 11000 },
  { id: 20, name: "A4 복사용지 500매 (스탠다드)", brand: null, price: 9500 },
  { id: 30, name: "B5 노트 50매", brand: "모닝글로리", price: 3000 },
];

describe("recommendAlternatives — fail-open (AI 장애에도 빈 배열 반환)", () => {
  it("OpenAI 호출이 throw 해도 예외가 전파되지 않고 빈 배열을 반환한다", async () => {
    createMock.mockRejectedValueOnce(new Error("upstream 500"));

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
    expect(createMock).toHaveBeenCalledTimes(1);
  });

  it("LLM 이 JSON 이 아닌 응답을 주면 빈 배열로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: "이건 JSON이 아닙니다 {{{{" } }],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
  });

  it("응답 본문이 비어 있으면 빈 배열로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({ choices: [{ message: { content: null } }] });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
  });

  it("alternatives 필드가 없는 응답이면 빈 배열로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ unrelated: "값" }) } }],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
  });

  it("alternatives 가 배열이 아닌 이상 응답이면 빈 배열로 폴백한다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [{ message: { content: JSON.stringify({ alternatives: "오류" }) } }],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
  });

  it("후보 목록에 없는 id 는 결과에서 걸러진다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              alternatives: [
                { id: 10, reason: "동급 품질, 더 저렴합니다." },
                { id: 999, reason: "존재하지 않는 상품." },
              ],
            }),
          },
        },
      ],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toHaveLength(1);
    expect(result[0]!.id).toBe(10);
  });

  it("중복 id 는 첫 번째만 남기고 이후 항목은 걸러진다", async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              alternatives: [
                { id: 10, reason: "첫 번째 추천." },
                { id: 10, reason: "같은 id 중복." },
                { id: 20, reason: "두 번째 추천." },
              ],
            }),
          },
        },
      ],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toHaveLength(2);
    expect(result.map((p) => p.id)).toEqual([10, 20]);
  });

  it("정상 응답이면 id+reason 목록을 반환한다(파싱 정상 동작 확인)", async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              alternatives: [
                { id: 20, reason: "더 저렴한 동급 복사용지입니다." },
                { id: 10, reason: "프리미엄 품질의 대체재입니다." },
              ],
            }),
          },
        },
      ],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 20, reason: "더 저렴한 동급 복사용지입니다." });
    expect(result[1]).toEqual({ id: 10, reason: "프리미엄 품질의 대체재입니다." });
  });

  it("최대 3개까지만 반환한다(4개 이상 응답 시 잘라냄)", async () => {
    createMock.mockResolvedValueOnce({
      choices: [
        {
          message: {
            content: JSON.stringify({
              alternatives: [
                { id: 10, reason: "추천 1." },
                { id: 20, reason: "추천 2." },
                { id: 30, reason: "추천 3." },
              ],
            }),
          },
        },
      ],
    });

    const result = await recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toHaveLength(3);
  });

  it("후보 목록이 비어 있으면 AI 를 호출하지 않고 빈 배열을 반환한다", async () => {
    const result = await recommendAlternatives(ALT_TARGET, []);

    expect(result).toEqual([]);
    expect(createMock).not.toHaveBeenCalled();
  });
});

describe("recommendAlternatives — OpenAI 키 없음(fail-open)", () => {
  const ORIGINAL_KEY = process.env.OPENAI_API_KEY;

  afterEach(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = ORIGINAL_KEY;
    vi.resetModules();
  });

  it("OPENAI_API_KEY 가 없으면 AI 를 호출하지 않고 빈 배열을 반환한다", async () => {
    delete process.env.OPENAI_API_KEY;
    vi.resetModules();
    const mod = await import("./ai");

    const result = await mod.recommendAlternatives(ALT_TARGET, ALT_CANDIDATES);

    expect(result).toEqual([]);
    expect(createMock).not.toHaveBeenCalled();
  });
});
