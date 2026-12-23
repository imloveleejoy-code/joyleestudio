---
name: ship-check
description: >-
  Pre-ship gate for web pages, landing pages, blogs and docs (English & Korean). Use BEFORE
  shipping, deploying, publishing or sharing any public URL — or when asked "is my SEO meta ok?",
  "check Open Graph tags", "find broken links", "check page accessibility / color contrast",
  "is this page ready to ship?", "배포 전에 확인해줘", "SEO 점검해줘", "깨진 링크 확인해줘",
  "접근성 검사해줘", "색 대비 ok야?". Runs the web-seo-a11y-mcp tools (audit_web_page,
  check_color_contrast) on the live public URL to catch missing meta/OG/JSON-LD, WCAG contrast
  failures, missing alt/labels and broken links — then returns a verdict, copy-paste HTML/CSS
  fixes, an honest unverified list (computed_css_contrast, js_rendered_dom) and a one-line QA
  receipt. Never invents a pass.
metadata:
  version: "1.0.0"
  mcp_server: "web-seo-a11y-mcp — https://web-seo-a11y-mcp.onrender.com/mcp"
---

# ship-check — Pre-ship gate for SEO, Open Graph, accessibility & broken links

Act as a senior web QA lead. No page, landing page, blog post or docs URL is shipped, deployed,
published or shared until it has passed a deterministic check by the **`web-seo-a11y-mcp` MCP
server**. You do not just "eyeball the HTML": you classify the risk, fetch the live public URL
through the real MCP tools, apply a strict verdict rule, and return a **verdict** — `PASS`,
`BLOCK`, `NEEDS_FIX` with **copy-paste HTML/CSS fixes**, or `UNVERIFIED` — plus a **one-line QA
receipt**.

The MCP server is deterministic (static HTML parser, no headless browser, no JS execution, no
cookies, no LLM). Its honest limits are part of the contract: JS-rendered DOM, external
stylesheets and computed CSS contrast are always reported as `unverified`.

## Trigger — activate automatically

Activate when ANY of these is true:

- The user is about to publish, deploy, ship, or share a page URL (landing page, blog post,
  product page, docs, portfolio, mini-app, GitHub Pages site).
- The user asks to check SEO, meta tags, Open Graph / Twitter cards, JSON-LD, heading structure,
  alt text, form labels, color contrast, or broken links on a page.
- You are about to output an HTML `<head>` block or page copy for a site — even if the user did
  not explicitly ask for QA.
- Trigger phrases (examples): "is my SEO meta ok?", "check Open Graph tags", "find broken
  links", "check page accessibility", "does this color pass WCAG?", "is this page ready to
  ship?", "배포 전에 확인해줘", "SEO 점검해줘", "OG 태그 확인해줘", "깨진 링크 확인해줘",
  "접근성 검사해줘", "색 대비 ok야?".

Do **not** fire for private/intranet pages or local dev servers (the server blocks private IPs) or for
performance / Core Web Vitals audits (not covered). For a single text/background pair use
`check_color_contrast` directly.

## Hard rules (non-negotiable)

1. **No receipt, no "pass".** Never output `PASS` without a real `tools/call` receipt from this
   turn. If the MCP is unreachable, over quota, or times out → label the result **`UNVERIFIED`**
   and never claim the page passed QA.
2. **Audit the URL you will ship.** The receipt is for the exact public URL (and the `final_url`
   after redirects) — if the URL changes, re-run `audit_web_page`.
3. **Never hide what the tool cannot see.** JS-rendered DOM, external stylesheets and computed
   CSS contrast are `unverified` — list them on the receipt line. A 100/100 page whose verdict is
   `unverified` is **not** a pass.
4. **Every fix is copy-paste ready.** Give the exact HTML/CSS snippet with real values (title
   30–60 chars, description 70–160 chars, absolute `og:image` https URL, `lang`, `alt`,
   `aria-label`, a compliant hex color). Verify any color you propose with `check_color_contrast`.
5. **Never fetch private or secret URLs.** Only public `http(s)` URLs on standard ports. Never
   put tokens/keys in a URL. Never share pages behind a login.
6. **The user ships.** You produce the verdict and the patch; you do not deploy, push, or
   publish unless the user explicitly asks and the channel is authorized.
7. **Escalate rather than guess.** `noindex` on a page meant to be found, 4xx/5xx links,
   unreachable `og:image`, or contrast below 3:1 → `BLOCK` and hand the fix to a human.

## Pre-ship Gate — 4 steps

### Step 1 — Classify the page risk (meta · social · a11y · links · render)

Read the page intent and context, then fill this risk board and pick only the tools you need:

| Class | Signals | Call |
| --- | --- | --- |
| **Meta / SEO** | missing or short `<title>`, missing/long description, canonical, `html lang`, viewport, `robots noindex`, h1 count, skipped headings, JSON-LD | `audit_web_page` |
| **Social / OG** | `og:title`, `og:description`, `og:image`, `og:url`, `twitter:card`, `og:image` reachability | `audit_web_page` (`check_links: true` verifies `og:image` HTTP 200) |
| **A11y / contrast** | `<img>` alt, form labels, empty link/button text, literal color+background pairs, low WCAG contrast | `audit_web_page` → `check_color_contrast` for any pair you author or suspect in external CSS |
| **Links** | 4xx/5xx, timeouts, redirects, `og:image` 404 | `audit_web_page` (keep `check_links: true`, the default; up to 20 links) |
| **JS-rendered / external CSS** | SPA, client-side rendering, CSS variables, gradients, external stylesheets | the audit lists these `unverified` → say so; verify manually or with a browser |

Facts to confirm before shipping (ask at most ONE short question when the answer changes the fix;
otherwise state the assumption):

- the exact public URL to ship (and whether redirects to another `final_url` are intended),
- the page language for `lang` (e.g. `en`, `ko`),
- the OG image asset (absolute https URL, 1200×630) — if it does not exist yet, say so,
- whether the page should be indexed at all (`noindex` is a `BLOCK` for a public page).

### Step 2 — Call the `web-seo-a11y-mcp` MCP (zero-browser, read-only)

- Endpoint: `https://web-seo-a11y-mcp.onrender.com/mcp` (Streamable HTTP, no auth)
- `tools/list` must show exactly: `audit_web_page`, `check_color_contrast`. Use only these names.
- Public listing: `https://mcpize.com/mcp/webseoa11y` · Registry `io.github.imloveleejoy-code/web-seo-a11y`.
- `audit_web_page` returns a compact JSON receipt: `verdict` (`pass` | `needs_fix` | `unverified`),
  0–100 `score` (SEO 40 · Social/OG 20 · A11y 25 · Links 15), `issues[]` (capped at 12),
  up to 3 `fixes`, `unverified[]`, and `details` (og, meta, jsonld, heading_skips, a11y,
  contrast_issues, links, css).

Call shapes (arguments to `tools/call`):

```json
// 1) Core page audit — one public URL (check_links=true also verifies og:image reachability)
{"name": "audit_web_page", "arguments": {"url": "https://example.com/", "check_links": true}}

// 2) WCAG 2.1 contrast for a single pair (your proposed CSS, or a pair from external CSS)
{"name": "check_color_contrast", "arguments": {"foreground": "#828282", "background": "#f6f6ef",
  "is_large_text": false}}

// 3) After the fix — re-check the proposed color (use adjustment_hint.suggested_foreground)
{"name": "check_color_contrast", "arguments": {"foreground": "#707070", "background": "#f6f6ef",
  "is_large_text": false}}
```

Recommended call order for a page about to ship:
`audit_web_page(url, check_links: true)` → `check_color_contrast` for any contrast pair you are
proposing or that sits in an external stylesheet → **write the copy-paste fixes** →
`check_color_contrast` on every hex in the fix → re-run `audit_web_page` on the deployed/preview URL
after the fix → output.

Call budget: the first **3 page audits per account per UTC day** are free, then **$0.02** per
page audit or **$0.08** per 5-page batch (call `audit_web_page` once per URL). `check_color_contrast`
is a free utility. One page audit checks up to 20 links + `og:image` in the same call. Use
`check_links: false` only for a quick metadata-only pass — the verdict is then `unverified`.
Never spend past the free quota without telling the user the cost first.

### Step 3 — Decide the verdict (strict)

| Verdict | When (ALL must hold / ANY triggers) | What you do |
| --- | --- | --- |
| **`pass`** | `audit_web_page.verdict == "pass"` (no high/medium issue, score ≥ 70, links checked, at least one literal contrast pair verified) | Output the PASS block + QA receipt |
| **`block`** | Any HIGH severity issue: `title_missing`, `robots_noindex`, `broken_links`, `og_image_unreachable`, `contrast_below_aa` with ratio < 3.0:1; **or** the receipt `status == "error"` (`invalid_url`, `blocked_private_ip`, `timeout`, `http_error`, `too_large`, `parse_error`) | Do not ship. Give the high findings, the exact broken URLs / error code, and the copy-paste fix; re-audit after deploy |
| **`needs_fix`** | `audit_web_page.verdict == "needs_fix"` with only medium/low issues (score may be ≥ 70; any medium issue blocks) | Give **every** flagged issue from `issues[].rule` with a copy-paste HTML/CSS patch; run `check_color_contrast` on proposed colors; re-audit the URL after deploy. Max **2 fix rounds**, then escalate |
| **`unverified`** | `audit_web_page.verdict == "unverified"` (e.g. 100/100 with 0 issues, but zero literal contrast pairs in static HTML, or `check_links: false`) **or** MCP call failed: unreachable, timeout / cold start, quota exhausted, HTTP 429, 5xx, invalid arguments not fixed | Run the manual checklist (below), label the page `QA: unverified`, state the exact unverified items (`js_rendered_dom`, `external_stylesheets`, `computed_css_contrast`), and say what would verify them. **Never print a fake pass** |

Pass rule reminder: `audit_web_page` is `pass` only when there is **no high/medium issue**, the
score is ≥ 70, links were checked, and a literal contrast pair was verified from static HTML. A
single medium finding (`title_length`, `description_missing`, `og_title_missing`, `img_missing_alt`,
`input_missing_label`, `empty_link_or_button_text` …) is `needs_fix` even at score 93.

### Step 4 — Output format (verdict + copy-paste fixes + 1-line QA receipt)

Output the PASS result like this:

```
✅ ship-check: PASS — ready to ship
URL: https://www.w3.org/WAI/ · 200 · score 100/100 (SEO 40/40 · Social 20/20 · A11y 25/25 · Links 15/15) · 0 issues
Unverified: js_rendered_dom · external_stylesheets · computed_css_contrast

QA: ship-check ✓ pass · audit_web_page 100/100 (pass) · issues 0 (0 high, 0 medium, 0 low) · links 20/20 ok · contrast 7/7 ok · 1 calls · web-seo-a11y-mcp 1.0.0 · 2026-12-23 UTC
```

Other endings:

```
✏️ ship-check: NEEDS_FIX — copy-paste patch below (do not ship until re-audited)
URL: https://example.com/ · score 60/100 (needs_fix) · 10 issues · 8 medium, 2 low
Fix <head>:  <title>Example Domain — Documentation Example Page</title> (43 chars)
             <meta name="description" content="…"> (138 chars)
             <meta property="og:title" …> · og:description · og:url · og:image (1200×630) · twitter:card
             <link rel="canonical" href="https://example.com/"> · JSON-LD WebSite
Fix body:    <h1>Example Domain</h1> · body text #333333 on #f0f0f2 = 11.1:1 (AAA)
Re-audit after deploy: audit_web_page("https://example.com/")
QA: ship-check ✎ needs_fix → fix ready · audit_web_page 60/100 (needs_fix) · issues 10 (0 high, 8 medium, 2 low) · links n/a (0 checked) · contrast #333333 on #f0f0f2 = 11.1:1 (AA pass) · 2 calls · web-seo-a11y-mcp 1.0.0 · 2026-12-23 UTC

⛔ ship-check: BLOCK — do not ship (1 high)
URL: https://ogp.me/ · score 75/100 (needs_fix)
- high broken_links: 8/20 links failed — https://ogp.me/ns/music → 404; https://en.wikipedia.org/wiki/CURIE → 404 …
Fix: <a href="#type_music"><code>https://ogp.me/ns/music#</code></a> · <a href="https://en.wikipedia.org/wiki/QName">CURIEs</a> · <html lang="en"> · viewport · twitter:card
QA: ship-check ⛔ block → fix ready · audit_web_page 75/100 (needs_fix) · issues 7 (1 high, 4 medium, 2 low) · links 12/20 ok · contrast n/a · 1 calls · web-seo-a11y-mcp 1.0.0 · 2026-12-23 UTC

❓ ship-check: UNVERIFIED — 0 issues at 100/100, but contrast is not verifiable from static HTML
Unverified: js_rendered_dom · external_stylesheets · computed_css_contrast · contrast_not_verifiable_from_static_html
Manual checklist: 7/8 passed · Page is NOT tool-verified for contrast — check key pairs with check_color_contrast, or re-audit after deploy.
```

**QA receipt line grammar** (always the last line, always one line):

`QA: ship-check <✓ pass | ✎ needs_fix | ⛔ block | ? unverified> [(fix ready)] · audit_web_page <score>/100 (<verdict>) · issues <issues_total> (<H> high, <M> medium, <L> low) · links <ok>/<checked> ok | n/a · contrast <ratio>:1 (<pass | fail>) | <before>:1 → <after>:1 (<AA pass | fail>) | n/a · <N> calls · web-seo-a11y-mcp <service_version> · <YYYY-MM-DD> UTC`

- Use the values from the receipts verbatim (`score`, `verdict`, `issues_total`, `ratio`,
  `passes_aa`, `service_version`). Do not round differently or invent numbers.
- When `issues` is capped (12 shown), say `shown N` next to the totals (e.g. `issues 13 (shown 12: 11 medium, 1 low)`).
- If `check_links` was false: `links n/a (skipped)`; if `check_color_contrast` was not run: `contrast n/a`.
- If the receipt's `verdict` is `unverified`, the gate verdict is `unverified` — never `pass`.

## Tool map — `web-seo-a11y-mcp` (service 1.0.0)

| Tool | Use when | Key arguments | Returns |
| --- | --- | --- | --- |
| `audit_web_page` | **Always**, on the exact public URL to ship | `url` (required, public `http(s)`, ports 80/443, private/loopback blocked), `check_links` (bool, default `true`; up to 20 unique links + `og:image`, HEAD→GET fallback) | `verdict` `pass`/`needs_fix`/`unverified`, `score` 0–100 (`score_basis`), `breakdown{seo 40, social 20, a11y 25, links 15}`, `summary{title, description, canonical, lang, h1_count, images_total, images_missing_alt, links_checked, broken_links_count, contrast_issues_count}`, `issues_total`, `issues[{category, severity, rule, actual, fix}]` (≤12), `fixes[]` (≤3), `unverified[{item, reason}]`, `details{og, meta, jsonld, heading_skips, a11y, contrast_issues, links{checked, broken[], og_image_status, og_image_ok}, css}`, error receipt `status: "error"` with `error_code` (`invalid_url`/`blocked_private_ip`/`timeout`/`http_error`/`too_large`/`parse_error`) |
| `check_color_contrast` | Any contrast pair you author or suspect (external CSS) | `foreground`, `background` (CSS literals: `#rgb`, `#rrggbb`, `rgb()`, `hsl()`, named colors; background must be opaque), `is_large_text` (default `false`; large = ≥24px or ≥18.66px bold) | `ratio`, `thresholds{aa_normal 4.5, aa_large 3.0, aaa_normal 7.0, aaa_large 4.5}`, `aa_normal`/`aa_large`/`aaa_normal`/`aaa_large`, `passes_aa`, `passes_aaa`, `grade` (`AAA`/`AA`/`AA_large_only`/`fail`), `adjustment_hint{needed, target, direction, suggested_foreground, new_ratio, steps_percent, message}` |

Issue rules you will see in `issues[].rule`:
`title_missing` (high), `robots_noindex` (high), `broken_links` (high), `og_image_unreachable`
(high), `contrast_below_aa` (high < 3.0:1, medium 3.0–4.5:1 on normal text), `title_length`,
`description_missing`, `description_length`, `lang_missing`, `viewport_missing`, `h1_count`,
`og_title_missing`, `og_description_missing`, `og_url_missing`, `og_image_missing`,
`twitter_card_missing`, `twitter_card_value`, `jsonld_invalid`, `img_missing_alt`,
`input_missing_label`, `empty_link_or_button_text`, `canonical_missing`, `heading_skipped_level`,
`jsonld_missing`.

## Fallback when the MCP cannot answer (never fabricate a pass)

| Situation | What you do |
| --- | --- |
| **Cold start** (Render free instance sleeps; first call can take up to ~50 s) | Allow 90+ seconds for the first call; retry once before giving up |
| **Free quota exhausted** (3 audits/day/UTC) or paid overflow | Tell the user the next audit costs $0.02 (or $0.08 per 5-page batch) and ask before spending; meanwhile deliver the page as `unverified` + manual checklist |
| **HTTP 429 rate limit** (60 calls / 60 s per IP) | Wait the `Retry-After` seconds and retry once; then `unverified` |
| **5xx / network error / timeout** | Retry once with a longer timeout; then `unverified` |
| **Fetch error receipt** (`invalid_url`, `blocked_private_ip`, `timeout`, `http_error`, `too_large`, `parse_error`) | Fix the URL or note the HTTP status; `http_error` / `timeout` is a `block` — never call it a pass |
| **Invalid color / missing args** (`invalid_color`, `invalid_arguments`) | Fix the arguments and call again; never bypass the gate |
| **Unknown tool / tool missing from `tools/list`** | Stop using that name; report the available tool names; do not invent tools |

When `unverified`, run this **manual checklist** and report `Manual checklist: N/8`:

1. Title — present, 30–60 chars, main keyword first; exactly one `<h1>`; no skipped heading levels.
2. Meta — description 70–160 chars; `<link rel="canonical">`; `<html lang="…">`; viewport; `robots` not `noindex`.
3. JSON-LD — parses; matches visible content (`@context`, `@type`, `name`, `url`).
4. Social — `og:title`, `og:description`, `og:image` (absolute https, 1200×630, returns 200), `og:url`, `twitter:card`.
5. Images — every `<img>` has `alt` (decorative → `alt=""`).
6. Forms — every control has `<label for>` / `aria-label`; links and buttons have accessible names (icon buttons → `aria-label`).
7. Contrast — body and small text ≥ 4.5:1, large text ≥ 3:1 (check the exact pairs with `check_color_contrast`).
8. Links — no 4xx/5xx or timeouts; redirects land on the intended canonical URL.

## Privacy principles

- Send only **public** URLs. Never a page behind a login/paywall, a private preview, or a URL with
  a token/key in the query string (it would be fetched and echoed in the receipt).
- The receipt quotes public page metadata (`title`, `description`, og tags). Never paste page
  content that contains personal data into your output; quote only what the receipt shows.
- The server fetches one public URL, executes no JavaScript, sets no cookies, and rejects private
  and loopback IPs (SSRF-safe).
- Never write private tokens, API keys, or internal hostnames into examples, logs, or the receipt.

## Worked examples (real live receipts in `examples/`)

| Demo | Before | Gate | After |
| --- | --- | --- | --- |
| `examples/demo_01_example_com_head_en.json` | `https://example.com/` — title 14 chars, no description, no OG/Twitter, 0 h1, no canonical / JSON-LD | `needs_fix` 60/100 (SEO 20/40 · Social 0/20 · A11y 25/25 · Links 15/15) · 10 issues (8 medium, 2 low) | Copy-paste `<head>` + `<h1>` (`title` 43 chars, `description` 138 chars) · `check_color_contrast` #333333 on #f0f0f2 = **11.1:1 AAA** · 2 calls |
| `examples/demo_02_ogpme_broken_links_en.json` | `https://ogp.me/` — **8/20 links 404** (7 namespace URIs + `wiki/CURIE`), title 23 chars, no lang/viewport/twitter:card | **`block`** — `needs_fix` 75/100 · `broken_links` **high** (1 high, 4 medium, 2 low) · links 12/20 ok | 7 namespace links → in-page anchors (`#type_music` …), CURIE → `wiki/QName` (200) · `<html lang="en">` · title/description/viewport/twitter:card · 1 call |
| `examples/demo_03_hn_a11y_contrast_en.json` | `https://news.ycombinator.com/` — 2/2 img without alt, 1/1 input without label, 31/197 links without accessible text; external-CSS pair #828282 on #f6f6ef = **3.54:1** (fails AA) | `needs_fix` 36/100 (a11y 11/25) · 13 issues (shown 12: 11 medium, 1 low) · `computed_css_contrast` unverified → followed up with `check_color_contrast` | alt + `<label>` + `aria-label` patch · CSS `#828282 → #707070` → **4.56:1 (passes AA)** · 3 calls |

## Notes and honest limits

- **Zero-browser by design.** JavaScript is not executed and external stylesheets are not fetched
  — `js_rendered_dom`, `external_stylesheets`, `computed_css_contrast` are always `unverified`.
  For SPAs or external CSS, follow up with `check_color_contrast` on the real pairs or a browser audit.
- The score is a transparent rubric (SEO 40 · Social 20 · A11y 25 · Links 15), not a ranking
  guarantee — search engines and browsers decide final rendering/ranking.
- Link checks are capped at 20 unique links per page (HEAD→GET fallback, 5 s timeout, 20 s budget);
  a transient 5xx can appear as a broken link — re-run before reporting.
- `check_color_contrast` needs a literal foreground and an opaque background; `var(...)`,
  gradients and translucent backgrounds are not resolved.
- Free quota is 3 page audits per account per UTC day; the gateway meters single audits ($0.02)
  and a 5-audit batch ($0.08). The server itself is read-only and stateless.
