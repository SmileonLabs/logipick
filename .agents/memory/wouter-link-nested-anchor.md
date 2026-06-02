---
name: wouter v3 Link nested-anchor pitfall
description: wouter v3 <Link> renders its own <a>; never wrap an inner <a>
---

# wouter v3 `<Link>` renders its own `<a>`

Put `className`, `onClick`, `data-testid` etc. **directly on `<Link>`** — do NOT
nest an inner `<a>` inside it.

**Why:** wouter v3 `<Link>` already emits an anchor element. A nested
`<Link><a>...</a></Link>` produces invalid `<a>` inside `<a>` DOM and a React
hydration/DOM-nesting console error, plus broken click behavior.

**How to apply:** When auditing/fixing this, search the WHOLE repo, not just the
obvious nav components — it hides in dashboards and card grids too. Grep:
`rg -U "<Link[^>]*>\s*<a" artifacts/<app>/src` must return nothing.
Real external links (`<a href="https://...">` to coupang/naver) are fine — only
the wouter `<Link>` wrapper is the problem.

# wouter v3 outer/catch-all route pattern

When wrapping a layout around many sub-routes, the OUTER route must be a **pathless
`<Route>`** (catch-all), NOT `<Route path="/">` and NOT `<Route path="/:rest*">`.

**Why:** In this project's wouter v3 + `base` setup, `path="/"` matches ONLY the
exact root (so /orders etc. render a totally blank page — outer route misses, layout
never mounts), and `path="/:rest*"` did NOT match the root "/" at all (so the
dashboard/admin home went blank). A pathless `<Route>` inside `<Switch>` always
matches as the fallback and reliably renders the layout for every non-login path.
Inner `<Switch>` routes then use absolute paths normally.

**How to apply:** Pattern is
`<Switch><Route path="/login" .../><Route>{isAdmin ? <AdminLayout>…</AdminLayout> : <Layout>…</Layout>}</Route></Switch>`.
Symptom that points here: a route renders a blank white page (no layout/sidebar) while
the API returns 200 — it's routing, not the page component.
