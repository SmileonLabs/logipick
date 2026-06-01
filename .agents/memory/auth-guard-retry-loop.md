---
name: Auth guard infinite refetch loop
description: Why an auth-gate component that observes /auth/me can spin into an infinite 401 refetch loop, and how to prevent it
---

# Auth guard infinite refetch loop

A top-level auth gate (`AuthGuard`) that calls `useGetMe()` and conditionally
renders a spinner while loading vs. children once resolved can fall into an
infinite refetch loop when the user is unauthenticated:

1. `/auth/me` returns 401 → query enters `error` state.
2. Guard renders children; a child also observes the same `/auth/me` query
   (e.g. a `Router` that reads the user to pick admin vs. normal routes).
3. TanStack Query's default `retryOnMount: true` **retries an errored query
   when a new observer mounts** → status flips back to `pending`.
4. Guard sees `pending` → renders spinner → children unmount → that observer
   detaches. Retry errors again → back to step 2. Loops ~150×/sec.

Diagnostic signature in logs: `status` oscillates `error → pending → error`
while `errorUpdateCount` keeps climbing and `dataUpdatedAt` stays 0.

**Why:** The churn comes from a second observer of the SAME query mounting/
unmounting every time the guard toggles between spinner and children, combined
with `retryOnMount` auto-retrying errored queries on each mount.

**How to apply:** On the QueryClient defaults set `retryOnMount: false` (plus
`retry: false`) so errored queries are not auto-retried when an observer
remounts. A non-zero `staleTime` further reduces remount refetch churn. This is
the targeted fix; `refetchOnMount` alone does not cause it because that governs
stale *successful* queries, not errored ones.
