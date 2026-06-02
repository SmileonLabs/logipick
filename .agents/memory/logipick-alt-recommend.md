---
name: Logipick alternative product recommendation
description: How GET /products/:id/alternatives mixes AI similarity matching with a deterministic price-ascending fallback, and why it must stay fully decoupled from order/credit logic.
---

# 대체 상품 추천 (AI alternatives)

`GET /products/:id/alternatives` (public, in `catalog.ts`) suggests substitute products **within the same category**.

## Rule
- Candidates = same `categoryId`, `isActive`, exclude self, ordered `reviewCount desc`, limit 25.
- AI step: `recommendAlternatives` (`lib/ai.ts`, gpt-4o-mini, fail-open) picks up to 3 by similarity, validates returned ids against the candidate set, dedups, trims reason ≤120 chars. Returns `[]` on no-key/error/no-good-match.
- Fallback (AI empty): sort candidates by `logipickPrice` **ascending**, prefer cheaper-than-target, else cheapest 3. Response carries `aiPowered` flag (false = fallback).
- `priceDiff = target.logipickPrice − alt.logipickPrice` (positive = alt cheaper); `cheaper = alt < target`; `priceDiffRate = priceDiff/base*100` rounded to 0.1.

**Why:** the model legitimately returns empty for items with no real substitute in-category (e.g. A4 copy paper among pens, KF94 mask among safety gear) — fallback must still give a useful, deterministic, price-ordered list. Architect flagged a bug where the no-cheaper branch used `reviewCount` order instead of price-ascending; both branches must sort by price.

**How to apply:** read-only catalog path only — never touch orders/credit. Any new AI matching feature should mirror this fail-open + deterministic-fallback shape so the UI always has content.
