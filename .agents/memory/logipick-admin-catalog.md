---
name: Logipick admin catalog PATCH semantics
description: Convention for the /admin/catalog/* update endpoints — PATCH is full-replace, not partial.
---

# Admin catalog PATCH = full replace

The `/admin/catalog/{products,categories,events}` PATCH endpoints in
`artifacts/api-server/src/routes/admin.ts` replace the **entire** record. Any field
not present in the request body is written as `null`/default, not preserved.

**Why:** Admin UI forms (`AdminProducts/AdminCategories/AdminEvents.tsx`) always send the
full object, so the server treats update as overwrite. Validation reuses the same
`AdminCreate*Body` shape for both create and update.

**How to apply:** Never send a partial PATCH body to these endpoints (e.g. price-only) —
it will wipe unsent fields (a curl test once nulled a category's icon this way). If true
partial updates are ever needed, change both the Zod body schema and the route's `.set({...})`
to merge against the existing row.
