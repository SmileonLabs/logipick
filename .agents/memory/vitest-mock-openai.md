---
name: Vitest mocking of OpenAI-backed fail-open helpers
description: How to unit-test ai.ts (classifySpending etc.) without real OpenAI calls
---
`artifacts/api-server/src/lib/ai.ts` evaluates `apiKey`/`client` at **import time** from `process.env.OPENAI_API_KEY`. To unit-test the fail-open branches:

- **throw / malformed-response cases**: mock the SDK so the constructed client's `chat.completions.create` is controllable.
  - `const { createMock } = vi.hoisted(() => ({ createMock: vi.fn() }));` then `vi.mock("openai", () => ({ default: class { chat = { completions: { create: createMock } }; } }));`
  - `vi.mock` factories are hoisted above normal `const`s, so the mock fn MUST come from `vi.hoisted` or you get "Cannot access X before initialization".
  - The test env has `OPENAI_API_KEY` set, so `client` is non-null and uses the mock.
- **no-key case**: static import already bound `client` (non-null). Re-evaluate the module: `delete process.env.OPENAI_API_KEY; vi.resetModules(); const mod = await import("./ai");` → `mod.aiEnabled === false`, returns NORMAL without calling create. Restore the env var in afterEach.

**Why:** these helpers are intentionally fail-open (external AI outage must not block orders); the tests lock that contract in without network calls.
