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
  type BudgetSuggestionInput,
  type ProcurementProposalInput,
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
