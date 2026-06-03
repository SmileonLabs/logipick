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

import { classifySpending } from "./ai";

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
