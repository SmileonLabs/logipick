---
name: Logipick AI 구매 사원 (autonomous reorder)
description: How the autonomous reorder proposal feature is structured and why credit logic is shared, not duplicated.
---

# AI 구매 사원 — 자율 재주문 제안 (Phase 1)

Operator-facing feature where the system predicts when recurring consumables run
out and proposes reorders to the company manager (ADMIN) for one-click approval.

## Rule
- **Numbers are deterministic, AI only phrases.** `lib/purchaseInsights.ts`
  `analyzeReorderCandidates` computes cadence/runout from COMPLETED order history
  (group by originalUrl, ≥2 buys, candidate when daysSinceLast ≥ cadence×0.8).
  `ai.ts phraseProcurementProposal` only writes the proposal sentence (fail-open
  template). Same split as burnRate.ts and the budget feature.
- **Approve reuses `createOrderAtomic`, never a second credit path.** The order
  helper (company-row FOR UPDATE + credit check + relative SQL deduction +
  throw{httpStatus,body}) was extracted from orders.ts POST so both the manual
  checkout and agent approve share one credit/5%-margin/concurrency source.
- **No auto-ordering.** Manager approves/dismisses each card manually.
- `POST /agent/run` dedups at TWO levels: app-level pending-key check AND a DB
  partial unique index (company_id, dedupe_key) WHERE status='PROPOSED' +
  onConflictDoNothing — so concurrent runs can't both insert the same PROPOSED.
- **Approve is concurrency-safe by claim-first:** conditional UPDATE
  PROPOSED→APPROVED claims the proposal before order creation (0 rows → 400). The
  PROPOSED revert on failure happens ONLY when order creation itself throws —
  never after an order exists (errors on the linkedOrderId update do NOT revert),
  so one approve = at most one order.

## Why
**Why deterministic numbers:** financial decisions (credit spend) must be
auditable and reproducible; an LLM hallucinating a quantity or price would
mis-spend company credit. This mirrors the established budget/sourcing pattern.
**Why share createOrderAtomic:** duplicating credit deduction risks divergent
behavior (lost-update races, double-deduction) — credit integrity must live in
one transactional place.
**Natural re-proposal suppression:** after approve, the new PENDING order counts
as a recent purchase, so that product drops out of the next run's candidates —
no extra dedup needed for approved items.

## How to apply
- Any new "agent action" that spends credit must call `createOrderAtomic`, not
  re-implement credit logic.
- Keep new analysis math in `purchaseInsights.ts`; route AI through fail-open
  helpers in `ai.ts`.
