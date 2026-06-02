---
name: api-server test harness
description: How DB-backed vitest+supertest integration tests are set up for the Logipick API, and the non-obvious gotchas.
---

# api-server integration test harness

vitest + supertest hitting the real Express `app` against the **real dev Postgres** (`@workspace/db`). Files: `artifacts/api-server/src/routes/*.test.ts`. Run: `pnpm --filter @workspace/api-server run test`.

## Non-obvious constraints

- **Mock external/AI calls or tests hit the network.** `OPENAI_API_KEY` and `NAVER_CLIENT_*` are set in this env, so `classifySpending` (`../lib/ai`) and `searchNaverShopping` (`../lib/naverShopping`) make **real** calls unless mocked. Use `vi.mock(..., importOriginal)` and spread the original so other exports survive (e.g. keep `NaverShoppingError` real — routes do `instanceof` on it).
- **Session cookie is hand-signed**, not cookie-parser signed: `logipick_session=base64url(JSON{userId,companyId}).HMAC-SHA256(payload, SESSION_SECRET)`.
- **companyId is derived from the DB user record, not the cookie.** A test user must actually belong to the company it acts on; faking companyId in the cookie won't scope requests.
- **Serial only.** `fileParallelism:false` in `vitest.config.ts` because tests share/mutate DB fixtures. Within a file, tests run sequentially too — rely on that for credit-delta assertions.
- **Clean up everything you insert** in `afterAll` (orders → items → users → companies), tracking created ids, since the DB is shared/persistent.

**Why:** these tests run against live infra with real secrets present; forgetting to mock or to clean up produces flaky/networked tests and pollutes the dev DB.
