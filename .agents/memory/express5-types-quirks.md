---
name: Express 5 @types augmentation & param typing quirks
description: Why custom Request props use a global Express.Request d.ts and why req.params values must be coerced to string in this repo
---

# Express 5 (`@types/express` 5.x) gotchas in api-server

## Custom `Request` properties must augment the global `Express` namespace, not `declare module "express"`
Adding `declare module "express" { interface Request {...} }` (or even `declare module "express-serve-static-core"`) **inline in a regular source file did not merge** into the `Request` type seen by route handlers — handlers kept erroring `Property 'sessionXxx' does not exist`. The working pattern is a dedicated ambient file `artifacts/api-server/src/types/express.d.ts`:

```ts
export {};
declare global {
  namespace Express {
    interface Request {
      sessionUserId?: number;
      sessionCompanyId?: number;
    }
  }
}
```
`@types/express-serve-static-core`'s `Request` extends the global `Express.Request`, so augmenting that namespace is the reliable, officially-supported route.

**How to apply:** any new custom `req.*` property goes in `src/types/express.d.ts`, never as an inline `declare module` in a `.ts` file.

## `req.params.<x>` widens to `string | string[]` when a route has middleware
With a single handler, `req.params.id` is `string`. As soon as a middleware is added (e.g. `router.get("/x/:id", requireAuth, handler)`), Express 5 `@types` stops inferring route params and values widen to `string | string[]`, so `parseInt(req.params.id)` fails typecheck.

**Fix used:** coerce — `parseInt(String(req.params.id))`. Applies to every `:id` route guarded by middleware.

**Why:** this is a `@types/express` 5.x overload-resolution behavior, not a runtime bug; the value is always a string at runtime.
