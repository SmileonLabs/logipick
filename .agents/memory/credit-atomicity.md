---
name: Logipick credit/financial-state atomicity
description: How credit-mutating order paths must be made concurrency-safe (transaction + row lock + relative SQL).
---

Any endpoint that mutates a company's `available_credit` (order create, cancel-via-status, review REJECT, admin status change) MUST be atomic. The original code used non-atomic read-modify-write and conditional-then-mutate, which double-restores or overspends under concurrent requests.

**Pattern (in orders.ts + admin.ts):**
- Wrap the whole check+mutate in `db.transaction(async (tx) => { ... })`.
- Lock the contended row with `.for("update")`:
  - create → lock the **company** row (serializes credit check+deduct across concurrent orders → no overspend).
  - cancel / review → lock the **order** row (serializes status transitions → the terminal `CANCELLED` guard then blocks the second concurrent request → no double-restore).
- Mutate credit with **relative SQL**, never read-modify-write: `availableCredit: sql\`${companiesTable.availableCredit} ± ${amount}\`` — eliminates lost-update races on the company row.
- Early-exit inside a transaction by `throw { httpStatus, body }`; rollback happens automatically; a single end-of-handler `catch (e) { if (e && typeof e.httpStatus === "number") res.status(e.httpStatus).json(e.body); else throw e; }` sends the response.
- Keep slow work (e.g. the LLM `classifySpending` call) **outside/before** the transaction so it doesn't hold row locks.

**Why:** architect review flagged HIGH credit double-restore/overspend. Verified fixed: two concurrent REJECTs on one flagged order → 1 success + 1 `400 이미 취소된 주문`, credit restored exactly once.

**How to apply:** reuse this exact shape for every future credit/budget-mutating path (e.g. Phase-2 department budgets). drizzle node-postgres supports `.for("update")` and `sql` relative expressions in `.set()`.
