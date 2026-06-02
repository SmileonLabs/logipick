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
