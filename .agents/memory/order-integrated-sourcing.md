---
name: Order-integrated sourcing invariant
description: Rules for the operator sourcing feature on order_items — what must never change, and the atomic PENDING guard pattern.
---

# Order-integrated sourcing (마진 개선)

Operator (SUPER_ADMIN) records a cheaper Naver supplier for the SAME product on a
PENDING order item (`order_items.sourced*`), improving Logipick's real margin.

## Hard invariant (do not break)
Customer-facing `logipickPrice`, company credit (여신), order totals, and order
status MUST NOT change in any sourcing path. Sourcing fields are purely internal/
informational. No product substitution — same product, cheaper supplier only.

**Why:** the customer already agreed a price; sourcing is back-office cost
optimization. Touching price/credit/status here would corrupt the credit-ledger
invariants maintained atomically in orders.ts/admin.ts.

## Schema split for exposure
Admin order detail uses OpenAPI `AdminOrderItem` (= OrderItem + sourced fields);
the customer-facing `OrderItem` stays clean (no sourced fields). orders.ts customer
serializer must never emit sourced fields; only admin.ts + sourcing.ts do.

## Atomic PENDING-only guard
Never do check-status-then-update (TOCTOU). Enforce PENDING in the UPDATE itself:
a single statement with an `exists` subquery requiring `orders.status='PENDING'`
for that item's order; if 0 rows returned → 400. This blocks a concurrent
PURCHASING/CANCELLED transition between the read and the write.

**How to apply:** any future write keyed by order_item that requires an order-state
precondition should use the same exists-guarded conditional UPDATE, not a separate
SELECT check.

## Trust boundary
POST /sourcing/items/:itemId/source re-searches Naver by keyword server-side and
matches the chosen `link` in server results; stores the SERVER price. Client-sent
price is never trusted (same pattern as POST /sourcing/records).
