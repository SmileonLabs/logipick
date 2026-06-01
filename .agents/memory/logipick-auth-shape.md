---
name: Logipick auth API shape
description: How auth endpoints return data and how to call useGetMe correctly
---

- `/auth/me` returns `UserWithCompany` **directly** (not wrapped). So in the UI: `me?.name`, `me?.company?.name`.
- `/auth/login` returns `AuthResponse { user: UserWithCompany }`. The login response wraps the user.
- `useGetMe` requires an explicit `queryKey` — always pass `getGetMeQueryKey()` in the query options, otherwise TypeScript errors.

**Why:** The OpenAPI spec defines `/auth/me` response as `UserWithCompany` (not `AuthResponse`), so Orval generates the hook to expect the unwrapped shape. The server must match this.

**How to apply:** Any time you access the current user in a component, use `useGetMe({ query: { queryKey: getGetMeQueryKey() } })` and access fields directly on `data` (not `data.user`).
