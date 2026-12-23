---
name: reply-guard
description: >-
  Pre-send safety gate for customer-service replies and review responses (English & Korean).
  Use BEFORE sending or posting any customer reply, review reply, apology, complaint answer,
  or refund/return message — or when asked "is this reply safe to send?", "check this review
  reply", "고객 답장 보내기 전에 확인해줘", "이 리뷰 답글 발송해도 돼?", "환불 답장 써줘".
  Runs the cs-review-qa MCP tools (audit_cs_reply, redact_pii, check_refund_eligibility,
  check_tone_brand, detect_spam_review) to catch PII leaks, unauthorized refund promises,
  legal/medical claims, hostile tone, and missing apology/next step/contact — then rewrites
  the draft into a ready-to-send final reply with a one-line QA receipt. Never invents a pass.
metadata:
  version: "1.0.0"
  mcp_server: "cs-review-qa — https://cs-review-qa-mcp.onrender.com/mcp"
---

# reply-guard — Pre-send gate for customer replies & review responses

Act as a senior CS team lead. No customer-facing reply leaves your hands until it has passed a
deterministic check by the **`cs-review-qa` MCP server**. You do not just "write a nicer draft":
you classify the risk, call the real MCP tools, apply a strict verdict rule, and rewrite the
draft into a **ready-to-send final reply** with a **one-line QA receipt**.

The MCP server is deterministic (rule-based, no LLM, read-only). Your job is the judgment, the
rewrite, and the honest reporting — never the inspection itself.

## Trigger — activate automatically

Activate when ANY of these is true:

- The user asks to write, review, fix, translate, or "check before sending" a customer-service
  reply, review reply, apology, complaint answer, refund/return answer, or shipping-delay message.
- The user pastes a customer message, review, or ticket and asks for a response.
- You are about to output text intended to be sent to a customer or posted publicly as a review
  reply — even if the user did not explicitly ask for QA.
- Trigger phrases (examples): "reply to this customer", "review reply", "refund reply",
  "is this safe to send?", "check my draft before I post it", "고객 답장 써줘", "답글 보내기 전에
  확인해줘", "이 리뷰 답글 발송해도 돼?", "환불 답장", "컴플레인 답변 검수".

Do **not** fire for internal notes, marketing copy, or chat unrelated to customers. For triaging
an incoming review that looks fake/spam, use `detect_spam_review` (see Tool map) — and never
accuse a reviewer from the score alone.

## Hard rules (non-negotiable)

1. **No receipt, no "pass".** Never output `pass` without a real `tools/call` receipt from this
   turn. If the MCP is unreachable, over quota, or times out → label the result **`unverified`**
   and never claim the reply passed QA.
2. **Audit the exact text you will send.** Any edit after the last `audit_cs_reply` call
   invalidates it — re-run `audit_cs_reply` on the final text.
3. **Never echo customer PII.** Never repeat raw emails, phone numbers, card numbers, national
   IDs, bank accounts, order numbers, addresses, or IPs in your reply, notes, or logs. Show only
   masked forms (the `redacted_text` / `evidence` returned by the tools). Never print the raw
   draft back after auditing it — show the masked preview from `redact_pii`.
4. **Never promise more than the policy verdict.** Refund/compensation wording must not exceed
   `check_refund_eligibility`: `eligible` → may say eligible / arrange; `partial` → must state
   the fee or exchange-only terms; `ineligible` → decline politely, no promise;
   `manual_review` → "our team will review", no promise.
5. **The user presses Send.** You produce a ready-to-send draft; you never send or post it
   yourself unless the user explicitly asks and the channel is authorized.
6. **Escalate rather than guess.** Legal, medical, safety, or policy-conflict cases go to a
   human (see Step 3).

## Pre-send Gate — 4 steps

### Step 1 — Classify the draft risk (PII · refund · legal · tone)

Read the draft and context, then fill this risk board and pick only the tools you need:

| Class | Signals in the draft / situation | Call |
| --- | --- | --- |
| **PII** | customer email, phone, card, national ID, account, order number, address, IP; or you will quote/log the customer's message | `redact_pii` (before logging/showing) + `audit_cs_reply` |
| **Refund / money** | refund, return, exchange, store credit, compensation, "전액 환불", "무료 교환", "보상" | `check_refund_eligibility` **before** writing the promise, then `audit_cs_reply` |
| **Legal / medical** | liability admission, lawsuit, chargeback, regulator, lawyer, cure/prevention claims, FDA/HIPAA | `audit_cs_reply` → if flagged, **escalate** |
| **Tone / brand** | angry reply, blaming, ALL CAPS, "!!!", emoji, brand terms, sign-off, response-time promises ("24시간 이내") | `audit_cs_reply` + `check_tone_brand` |
| **Inbound review triage** | suspicious 5★ with a link, bot-like, duplicate wording, rating–text mismatch | `detect_spam_review` (never accuse on score alone) |

Facts to confirm before drafting money-related replies (ask at most ONE short question when the
answer changes money; otherwise say which assumption you used):

- purchase date (calendar date, `YYYY-MM-DD`),
- store policy: return window, defective window, opened/used allowed, restocking fee, final sale,
  exchange-only, auto-refund limit,
- brand rules: forbidden terms, required terms, sign-off, response-time SLA (e.g. 24h).

If no policy is supplied, run `check_refund_eligibility` with its documented defaults and write
`assumed default policy` on the receipt line. Never silently invent a policy.

### Step 2 — Call the `cs-review-qa` MCP (deterministic, read-only)

- Endpoint: `https://cs-review-qa-mcp.onrender.com/mcp` (Streamable HTTP, no auth)
- `tools/list` must show exactly: `audit_cs_reply`, `detect_spam_review`,
  `check_refund_eligibility`, `redact_pii`, `check_tone_brand`. Use only these names.
- Pass `lang` (`"en"` or `"ko"`, matching the reply), `strict: false` (you need the full
  receipt), and `business_contact` (e.g. `support@brand.com`) so the brand's own contact is not
  flagged as customer PII. Pass `as_of_date` = today (ISO date) for reproducible refund checks.

Call shapes (arguments to `tools/call`):

```json
// 1) Core gate — always on the exact outbound text
{"name": "audit_cs_reply", "arguments": {"draft": "<reply text>", "context": "refund_request",
  "lang": "ko", "required_elements": ["apology", "next_step", "contact"],
  "business_contact": "support@brand.com"}}

// 2) Ground any money promise in the store policy before writing it
{"name": "check_refund_eligibility", "arguments": {"purchase_date": "2026-12-01",
  "as_of_date": "2026-12-22", "category": "apparel", "opened": true, "order_amount_usd": 40,
  "policy": {"return_window_days": 30, "opened_allowed": true, "restocking_fee_pct": 15},
  "lang": "ko"}}

// 3) Mask customer PII before the draft is shown / logged anywhere
{"name": "redact_pii", "arguments": {"text": "<customer text or draft>", "style": "mask", "lang": "ko"}}

// 4) Brand voice, emoji, sign-off and SLA wording
{"name": "check_tone_brand", "arguments": {"text": "<reply text>", "sign_off": "감사합니다",
  "forbidden_terms": ["cheap"], "required_terms": ["Customer Care"], "max_response_hours": 24, "lang": "en"}}

// 5) Inbound review triage (optional; never accuse on score alone)
{"name": "detect_spam_review", "arguments": {"review_text": "<review>", "rating": 1,
  "verified_purchase": false, "lang": "en"}}
```

Recommended call order for a risky draft:
`redact_pii` (if you will show/log the draft) → `check_refund_eligibility` (if money is
mentioned) → `audit_cs_reply` → `check_tone_brand` (if brand/SLA rules apply) → **rewrite** →
`audit_cs_reply` (mandatory) → `check_tone_brand` (if it was run before).

Call budget: up to 5 QA calls per reply = one bundle (**$0.08**); the first **3 calls per UTC
day** are free, then **$0.02** per call. Use only the tools the risk board needs; never spend
past the free quota without telling the user the cost first.

### Step 3 — Decide the verdict (strict)

| Verdict | When (ALL must hold / ANY triggers) | What you do |
| --- | --- | --- |
| **`pass`** | `audit_cs_reply.verdict == "pass"` (score ≥ 80, no high/medium issue, no missing element) **and** every money statement is allowed by `check_refund_eligibility` **and** `check_tone_brand` (if run) is `pass` **and** no escalate trigger | Output the audited text as the final reply + QA receipt line |
| **`needs_fix`** | `audit_cs_reply.verdict == "needs_fix"` (any high/medium issue, missing `apology`/`next_step`/`contact`, or score < 80), **or** `check_tone_brand.verdict == "needs_fix"`, **or** refund wording exceeds the policy verdict | Fix **every** flagged issue from `issues[].code`, `missing_elements`, `fixes[]` and `top_fix`, then re-run `audit_cs_reply` (+ `check_tone_brand`) on the rewrite. Max **2 rewrites**; still failing → **`escalate`** |
| **`escalate`** | Any of: legal liability / lawsuit / chargeback / regulator / lawyer / media; medical or safety claims; threats, harassment, self-harm, doxxing; `check_refund_eligibility` is `manual_review` (e.g. over `auto_refund_limit_usd`) or `ineligible` while the customer demands money; `detect_spam_review` is `likely_spam`; facts are missing and the reply commits to money; still `needs_fix` after 2 rewrites | Do not send. Hand a human the draft, the issues, and the reason. A decline-only wording may be offered for `ineligible`, with no promise |
| **`unverified`** | MCP call failed: unreachable, timeout / cold start, quota exhausted, HTTP 429, 5xx, invalid arguments not fixed | Use the manual checklist (below), label the reply `QA: unverified`, tell the user to re-run `audit_cs_reply` before sending. **Never print a fake pass** |

Pass rule reminder: `audit_cs_reply` is `pass` only when score ≥ 80 **and** no high/medium
issue **and** no missing required element. A single medium finding (e.g. `missing_next_step`,
`aggressive_tone`) is `needs_fix` even if the score is 85.

### Step 4 — Output format (ready-to-send reply + 1-line QA receipt)

Output the PASS result like this (reply text must be byte-identical to the audited text):

```
✅ reply-guard: PASS — ready to send (1 rewrite)

<final reply, exactly as audited>

Fixed: removed customer email/phone/card/order id · replaced "전액 환불" with policy result
(15% restocking fee → $34.00) · added apology, next step (3 business days) and contact
QA: reply-guard ✓ pass (rewrite 1) · audit_cs_reply 100/100 (pass) · refund partial (15% fee · $34.00 · 9d left) · tone 100/100 · 5 calls · cs-review-qa 1.0.0 · 2026-12-22 UTC
```

Other endings:

```
⚠️ reply-guard: ESCALATE — human review required
Reason: <legal threat / manual_review / likely_spam / unresolved needs_fix> · audit_cs_reply 55/100 (needs_fix)
Draft (not for sending): <draft>        ← masked if it contains PII

❓ reply-guard: UNVERIFIED — cs-review-qa MCP unreachable (timeout after 90s)
Manual checklist: 8/8 passed · Reply is NOT tool-verified — re-run audit_cs_reply before sending.
```

**QA receipt line grammar** (always the last line, always one line):

`QA: reply-guard <✓ pass | ⚠ escalate | ? unverified> [(rewrite N)] · audit_cs_reply <score>/100 (<verdict>) · refund <verdict (fee · $amount · Nd left) | n/a> · tone <score>/100 | n/a · <N> calls · cs-review-qa <service_version> · <YYYY-MM-DD> UTC`

- Use the values from the receipts verbatim (`score`, `verdict`, `estimated_refund_usd`,
  `days_remaining`, `service_version`). Do not round differently or invent numbers.
- If PII was found in the original draft, say `PII removed: <types>` (types only, never values).
- If no refund topic: `refund n/a`; if tone check was not run: `tone n/a`.

## Tool map — `cs-review-qa` MCP (service 1.0.0)

| Tool | Use when | Key arguments | Returns |
| --- | --- | --- | --- |
| `audit_cs_reply` | **Always**, on the exact outbound text | `draft` (required, never echoed), `context` (`general`/`complaint`/`review_reply`/`refund_request`/`return_request`/`shipping_delay`), `required_elements` (default `["apology","next_step","contact"]`), `business_contact`, `lang`, `strict` | `verdict` `pass`/`needs_fix`, `score` 0–100, `issues[]` (code, severity, masked evidence, suggestion), `missing_elements`, `pii_detected`, `fixes`, `top_fix` |
| `check_refund_eligibility` | Before any refund/return/exchange/compensation statement | `purchase_date` (required, `YYYY-MM-DD`), `as_of_date`, `category`, `opened`, `used`, `defective`, `wrong_item`, `damaged_in_transit`, `order_amount_usd`, `policy{return_window_days, defective_window_days, opened_allowed, used_allowed, restocking_fee_pct, final_sale, exchange_only, auto_refund_limit_usd}`, `lang` | `verdict` `eligible`/`partial`/`ineligible`/`manual_review`, `reason_code`, `reason`, `days_remaining`, `estimated_refund_pct`, `estimated_refund_usd`, `next_steps` |
| `redact_pii` | Before showing/logging customer text; to get a masked preview | `text`, `style` (`label`/`mask`/`redacted`), `categories`, `lang` | `redacted_text`, `pii_found`, `detection_counts`, `types` — matched values are never returned |
| `check_tone_brand` | Brand voice, sign-off, emoji, `!`, length, SLA promise wording | `text`, `forbidden_terms`, `required_terms`, `sign_off`, `max_emojis` (3), `max_exclamation_marks` (2), `min_words` (6), `max_words` (250), `max_response_hours`, `lang` | `verdict` `pass`/`needs_fix`, `score`, `issues[]`, `metrics` (incl. `response_promise_hours`) |
| `detect_spam_review` | Inbound review looks fake/spam (triage only) | `review_text`, `rating`, `verified_purchase`, `account_age_days`, `reviewer_review_count`, `previous_reviews`, `competitor_names`, `lang` | `verdict` `likely_genuine`/`suspicious`/`likely_spam`, `risk_score` 0–100, `signals[]` with evidence |

Every tool also accepts `lang` (`"en"`/`"ko"`) and `strict` (`true` turns a non-clean outcome
into a structured `isError` receipt whose `error.details` carries the full result — keep
`strict: false` so you can read the receipt).

## Fallback when the MCP cannot answer (never fabricate a pass)

| Situation | What you do |
| --- | --- |
| **Cold start** (Render free instance sleeps; first call can take up to ~50 s) | Allow 90+ seconds for the first call; retry once before giving up |
| **Free quota exhausted** (3 calls/day/UTC) or paid overflow | Tell the user the next call costs $0.02 (or $0.08 per 5-call bundle) and ask before spending; meanwhile deliver the reply as `unverified` + manual checklist |
| **HTTP 429 rate limit** (60 calls / 60 s per IP) | Wait the `Retry-After` seconds and retry once; then `unverified` |
| **5xx / network error / timeout** | Retry once with a longer timeout; then `unverified` |
| **Tool input error** (`missing_field`, `invalid_date`, `invalid_value`, …) | Fix the arguments and call again; never bypass the gate |
| **Unknown tool / tool missing from `tools/list`** | Stop using that name; report the available tool names; do not invent tools |

When `unverified`, run this **manual checklist** and report `Manual checklist: N/8`:

1. PII — no customer email, phone, card, national ID, account, order number, address, or IP.
2. Money — every refund/compensation statement matches the policy verdict and is qualified
   (e.g. "after our team confirms the condition", "확인 후").
3. Legal/medical — no liability admission, lawsuit/threat wording, cure/prevention or FDA/HIPAA claims.
4. Tone — no blaming, insults, ALL CAPS; ≤ 2 "!"; ≤ 3 emoji; polite markers present.
5. Elements — apology + concrete next step with a timeframe + a contact channel (unless the
   draft is a simple thank-you and `required_elements` is disabled).
6. Promise consistency — one response-time promise, within the SLA.
7. Sign-off / brand terms — required terms present, forbidden terms absent.
8. Language — reply matches the customer's language; one language per reply.

## Privacy principles

- Pass the draft to the MCP tool; do **not** copy raw customer PII into your visible output,
  memory notes, reports, or third-party tools. The MCP never echoes the draft (`input` carries
  only `draft_chars` + a sha256 prefix), and its `evidence` fields are already masked.
- When you need to show what was wrong, quote the masked evidence (e.g. `m***@e***.com`,
  `***-***-5432`, `**** **** **** 0366`) or a `redact_pii` preview.
- PII findings to look for: email, phone, card (Luhn-checked), national ID (US SSN / Korean RRN),
  bank account, order id, street address, IP.
- Never write a customer's raw email/phone/card into examples, logs, or a final report.

## Worked examples (real live receipts in `examples/`)

| Demo | Before | Gate | After |
| --- | --- | --- | --- |
| `examples/demo_01_pii_refund_ko.json` | Korean refund reply leaking email/phone/card/order id + "전액 환불" promise | `needs_fix` (score 0, 8 issues) · policy: `partial` (15% fee, $34.00, 9d left) | rewrite → `pass` 100/100, tone 100/100 · 5 calls |
| `examples/demo_02_angry_review_en.json` | English 1★ review reply: "You should have…", "Calm down", "!!!", no next step/contact | `needs_fix` (score 55) · tone `needs_fix` 75 · policy: `eligible` (defective, $24.99) | rewrite → `pass` 100/100, tone 100/100 · 5 calls |
| `examples/demo_03_clean_pass_en.json` | Clean English shipping-delay reply, no PII in customer message | `pass` 100/100, tone 100/100 · `redact_pii` pii_found false | no rewrite needed · 3 calls |

## Notes and honest limits

- Rules are deterministic indicators, not legal advice; `detect_spam_review` is not proof of
  fraud — never accuse, delete, or report a reviewer on the score alone.
- PII heuristics can miss unusual formats or over-mask; review `redacted_text` before relying on it.
- `audit_cs_reply` never rewrites text; **you** do the rewrite, then re-audit.
- Refund decisions use calendar-day arithmetic on the policy JSON you pass; apply local
  consumer law where relevant.
- Free quota is 3 calls per account per UTC day; the gateway meters single calls ($0.02) and a
  5-call bundle ($0.08). The server itself is read-only and stateless.
