---
name: Coupang/Naver bookmarklet option scraping
description: Non-obvious external-site quirks when scraping purchase options from Coupang/Naver product pages via the import bookmarklet
---

# Coupang/Naver import option scraping

## Coupang variant options have NO inline price in the option text
Coupang PDP renders variants as native `<select>` (`select.prod-option__select-box`, inside `.prod-option`) or `li.prod-option__unit`. The option text is just the variant label (e.g. `120매, 4개`) — **the price is NOT in the text**; it loads via JS into `span.total-price` only after you select that option.

**Why:** an early bookmarklet required `원` to appear in each option's text before capturing it. That silently dropped every Coupang variant (they have no `원`), so imported products came back with `options: []`.

**How to apply:** when scraping options, capture the label even when no inline price is present; fall back to the product's currently-displayed base price for that option, and only use a parsed inline price when one exists (`...원`). Naver / some Coupang dropdowns DO put price inline (e.g. `1L × 1개 9,790원`) — parse those. Always skip placeholders (`옵션 선택`/`선택해주세요`), sold-out, and duplicate labels.

**Consequence/limitation:** for price-less Coupang variants, all captured options share the base price (per-variant price isn't in the static DOM). This is intentional best-effort — the label (→ optionInfo) is the important part; the operator confirms price at purchase.

## Bookmarklet changes require RE-INSTALL by the user
The bookmarklet code is embedded in the Import page and copied into the user's browser bookmark when they install it. Editing the bookmarklet source in the app does NOT update bookmarks already saved. After any bookmarklet logic change, the user must drag/re-install the bookmarklet again, then re-import. Re-import updates existing catalog rows because scrape fields (name/price/images/options) are refreshed on `external_url` ON CONFLICT.

## Server-side fetch of Coupang is blocked
`curl`/server fetch of coupang.com returns HTTP 403 (bot block) — cannot inspect live DOM or scrape options server-side. Option scraping is bookmarklet-only (runs in the user's real authenticated browser). `/products/extract` returns `options: []`.
