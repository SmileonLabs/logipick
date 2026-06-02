---
name: Logipick Naver Shopping sourcing
description: Decisions for the semi-automatic Naver lowest-price sourcing feature (search + saved records, no auto-ordering).
---

# 네이버 쇼핑 최저가 소싱 (반자동)

SUPER_ADMIN-only ops feature: search Naver Shopping for a keyword's lowest price and save sourcing snapshots. **No auto-ordering** — entirely separate from order/credit flows; managers just look and decide.

## Naver Shopping API: sort=sim, not asc
Use `sort=sim` (relevance, display ~20) then compute the min price client-side, NOT `sort=asc`.
**Why:** `sort=asc` returns junk — print-on-demand / per-page services at ~10원 that aren't the real product. `sim` + manual min gives sane results (e.g. A4 2500매 → 11,200원).
**How to apply:** any new Naver shop.json query in `lib/naverShopping.ts` keeps `sort=sim` and derives lowest from the relevance set.

## Server re-searches; never trust client prices
`POST /sourcing/records` ignores any client-supplied prices — it re-runs `searchNaverShopping(keyword)` server-side and computes lowest + spread from the fresh result before persisting the snapshot.
**Why:** prices are money-adjacent; a client could spoof a fake "lowest" to fabricate savings.

## Spread math
catalogPrice (only when productId given) = `ceil(product.price × 1.05)` (자사 마진 포함가, NOT raw cost). spread = catalogPrice − lowestPrice (positive = our price higher = 절감 가능). spreadRate = spread/catalogPrice × 100.

## Errors are explicit (no fallback)
Missing `NAVER_CLIENT_ID`/`NAVER_CLIENT_SECRET` → 503; upstream/network failure → 502. `NaverShoppingError` carries `httpStatus`. No random/placeholder fallback data.

## curl gotcha
Korean query strings must be URL-encoded: `curl ... --data-urlencode "query=A4 복사용지" -G`. Passing raw Korean bytes in the URL yields a 400 (empty-query guard), which looks like a bug but is just unencoded input.
