# API Documentation — CloudLedger REST API

Base URL: `https://<your-api>.onrender.com/api/v1` (local: `http://localhost:5000/api/v1`)

- All requests/responses are JSON unless stated (uploads are `multipart/form-data`; exports return files).
- **Success envelope:** `{ "success": true, "message": "...", "data": {...}, "meta": {...}? }`
- **Error envelope:** `{ "success": false, "message": "...", "errors": [{ "field", "message" }]? }`
- **Auth:** protected endpoints require `Authorization: Bearer <JWT>`. Missing/expired token → `401`.
- **Rate limits:** 300 req/15 min per IP API-wide; 20 failed attempts/15 min on auth endpoints (`429`).
- A ready-made Postman collection: [`postman/CloudLedger.postman_collection.json`](../postman/CloudLedger.postman_collection.json).

## Status codes used

| Code | Meaning |
|---|---|
| 200 / 201 | OK / resource created |
| 400 | Validation failed (see `errors` array) |
| 401 | Missing/invalid/expired token, or bad credentials |
| 404 | Resource or route not found |
| 409 | Conflict (email already registered) |
| 413/400 | File too large (Multer) |
| 429 | Rate limited |
| 500 | Unexpected server error (no internals leaked) |
| 502 / 503 | S3 / database temporarily unavailable |

---

## Health

### `GET /api/health`  (no version prefix, no auth)
Purpose: liveness probe for Render health checks / uptime monitors.

Response `200`: `{ "success": true, "message": "CloudLedger API is healthy", "uptime": 123.45 }`

---

## Auth

### `POST /auth/register`
Purpose: create an account and start a session.
Auth: none. Rate limit: strict.

Body:
```json
{ "name": "Anjali Solanki", "email": "anjali@example.com", "password": "Secret@123" }
```
Validation: `name` 2–60 chars · valid email (normalised) · password ≥8 chars with upper+lower+digit.

Response `201`:
```json
{
  "success": true,
  "message": "Account created successfully",
  "data": {
    "token": "eyJhbGciOi...",
    "user": { "_id": "...", "name": "Anjali Solanki", "email": "anjali@example.com", "currency": "INR", "monthlyBudget": 0 }
  }
}
```
Errors: `400` validation · `409` email exists.

### `POST /auth/login`
Body: `{ "email": "...", "password": "..." }`
Response `200`: same shape as register.
Errors: `401` `"Invalid email or password"` (identical for unknown email vs wrong password — anti-enumeration) · `429` after repeated failures.

### `GET /auth/me` 🔒
Purpose: restore a session from a stored token.
Response `200`: `{ "data": { "user": {...} } }`

### `POST /auth/forgot-password`
Purpose: email a password-reset link. Rate limited.
Body: `{ "email": "..." }`
Response `200`: always `"If an account exists for that email, a reset link has been sent."` — identical for registered and unregistered addresses (anti-enumeration). In development without SMTP configured, `data.devResetUrl` carries the link so the flow stays testable; never returned in production.

Security: a 256-bit random token is emailed, but only its **SHA-256 hash** is stored, with a 60-minute expiry. See [EMAIL_SETUP.md](EMAIL_SETUP.md).

### `POST /auth/reset-password`
Purpose: consume the token and set a new password. Rate limited.
Body: `{ "token": "<from the email link>", "newPassword": "..." }` (same password policy as register).
Response `200`: `{ "data": { "token", "user" } }` — the user is signed in immediately.
Errors: `400` invalid/expired/already-used token · `400` weak password.

---

## Exchange rates 🔒

### `GET /rates?base=INR`
Purpose: live FX rates used to display amounts in the user's chosen currency.
Source: [open.er-api.com](https://open.er-api.com) — free, no API key. Cached server-side for 6 hours.

Response `200`:
```json
{ "base": "INR", "rates": { "INR": 1, "USD": 0.010511, "EUR": 0.009102, ... },
  "fetchedAt": 1754493000000, "stale": false,
  "currencies": [ { "code": "USD", "name": "US Dollar", "symbol": "$" }, ... ] }
```

**How currency works:** amounts are *stored* in the user's `baseCurrency` (set at registration, default INR). The profile's `currency` is a **display** preference — figures are converted at today's rate for display and for PDF/CSV exports, but stored data is never rewritten, so switching currencies is lossless and reversible.

This endpoint never fails hard: if the upstream API is down it returns the last cached rates with `stale: true`, or 1:1 rates with `unavailable: true`, so the dashboard always renders.

## Income (all 🔒)

### `GET /incomes/meta`
Response: `{ "data": { "sources": ["Salary", "Freelance", ...] } }`

### `GET /incomes` · `POST /incomes` · `GET|PUT|DELETE /incomes/:id`
Mirror the expense endpoints. Body fields: `title`* (2–100) · `amount`* (0.01–100,000,000) · `source`* (enum) · `date`* (ISO) · `description` (≤500) · `notes` (≤1000).
List query params: `page`, `limit`, `search`, `source`, `dateFrom`, `dateTo`, `minAmount`, `maxAmount`, `sortBy`, `order`.

### `GET /incomes/overview`
Purpose: everything the Income page needs.
Response data: `{ summary: { monthTotal, monthCount, yearTotal, topSource }, bySource[], monthlyTrend[], recent[] }`

### `GET /incomes/position`
Purpose: **the income-driven budget** for the current month.
```json
{ "position": {
  "month": "2026-08", "income": 100000, "incomeCount": 2,
  "spent": 3299, "expenseCount": 2,
  "budget": 100000, "budgetSource": "income",
  "remaining": 96701, "net": 96701,
  "usedPercent": 3, "savingsRate": 97
} }
```
`budgetSource` is `"income"` when that month has recorded income and the user's `budgetMode` is `income` (default); otherwise `"fixed"`, falling back to the profile's `monthlyBudget`.

---

## Autopay — scheduled transactions (all 🔒)

A rule produces real Expense/Income documents when its `nextRunDate` arrives. Due rules are settled lazily whenever `/expenses/dashboard` or `/autopays` is called, so nothing is missed even on hosting that sleeps.

### `GET /autopays/meta`
Returns `frequencies`, `types`, `sources`, `categories`, `paymentMethods` for the form.

### `GET /autopays`
Processes anything due, then returns `{ autopays[], pending[] }`.
`pending[]` are occurrences awaiting confirmation: `{ autopayId, pendingId, title, type, category|source, dueDate, amount }`.

### `POST /autopays`
Body: `title`* · `amount`* · `type` (`expense`|`income`, default expense) · `frequency`* (`once`|`weekly`|`monthly`|`quarterly`|`yearly`) · `nextRunDate`* (ISO, may be in the past — it settles immediately) · `endDate` · `autoConfirm` (bool, default true) · `notes`.
Expense rules also require `category` + `paymentMethod`; income rules require `source`.

**`autoConfirm`** is the per-rule behaviour switch: `true` posts silently on the due date (fixed amounts like Netflix); `false` queues the occurrence for the user to confirm (variable bills like electricity).

### `PUT /autopays/:id` · `DELETE /autopays/:id`
Update any field (including `active` to pause/resume) or delete the rule. Transactions already created are kept.

### `POST /autopays/:id/pending/:pendingId/confirm`
Body (optional): `{ "amount": 2650 }` — override the amount, which is the point of manual confirmation for bills that vary each month.
Response `200`: the updated rule.

### `POST /autopays/:id/pending/:pendingId/skip`
Dismisses a queued occurrence without creating a transaction.

---

## Expenses (all 🔒)

### `GET /expenses/meta`
Purpose: canonical category / payment-method enums for dropdowns.
Response `200`: `{ "data": { "categories": ["Food & Dining", ...], "paymentMethods": ["Cash", ...] } }`

### `GET /expenses`
Purpose: paginated, filtered, sorted list (powers the list page + live search).

Query parameters (all optional, all validated):

| Param | Type | Notes |
|---|---|---|
| `page` | int ≥1 | default 1 |
| `limit` | int 1–100 | default 10 |
| `search` | string ≤100 | full-text over title/description/notes/tags |
| `category` | enum | exact match |
| `paymentMethod` | enum | exact match |
| `dateFrom` / `dateTo` | ISO date | inclusive range |
| `minAmount` / `maxAmount` | float ≥0 | inclusive range |
| `sortBy` | `date`\|`amount`\|`title`\|`createdAt` | default `date` |
| `order` | `asc`\|`desc` | default `desc` |

Example: `GET /expenses?search=lunch&category=Food%20%26%20Dining&minAmount=100&page=1&limit=10&sortBy=amount&order=desc`

Response `200`:
```json
{
  "success": true,
  "message": "Expenses fetched",
  "data": { "expenses": [ { "_id": "...", "title": "Team lunch", "amount": 1450.5, "receipt": { "key": "...", "url": "https://s3...X-Amz-Expires=3600..." } } ] },
  "meta": { "total": 42, "page": 1, "limit": 10, "totalPages": 5 }
}
```

### `POST /expenses`
Purpose: create an expense, optionally with a receipt in the same request.
Content type: `application/json`, or `multipart/form-data` when a file is attached (field name **`receipt`**; `tags` may be a JSON string).

Body fields: `title`* (2–100) · `amount`* (0.01–10,000,000) · `category`* (enum) · `paymentMethod`* (enum) · `date`* (ISO) · `description` (≤500) · `notes` (≤1000) · `tags` (≤10 strings).
File rules: JPEG/PNG/WebP/PDF, ≤5 MB.

Response `201`: `{ "data": { "expense": {...} } }` — with `receipt.url` presigned if a file was uploaded.
Errors: `400` validation/file type/size · `502` S3 unavailable.

### `GET /expenses/:id`
Response `200`: the expense with a fresh presigned `receipt.url` (valid 1 h).
Errors: `400` malformed id · `404` not found **or owned by another user** (indistinguishable by design).

### `PUT /expenses/:id`
Purpose: partial update of any field subset (receipt managed via its own endpoints).
Response `200`: updated expense. Errors: `400`, `404`.

### `DELETE /expenses/:id`
Deletes the expense **and** its S3 receipt object.
Response `200`: `{ "message": "Expense deleted", "data": null }`

### `POST /expenses/:id/receipt`
Purpose: upload or **replace** the receipt. `multipart/form-data`, field `receipt`.
Behaviour: new file uploaded first, DB updated, old S3 object deleted after — no window where the record points at nothing.
Response `200`: expense with new `receipt.url`.

### `DELETE /expenses/:id/receipt`
Removes the file from S3 and clears the subdocument.
Errors: `400` "This expense has no receipt" · `404`.

### `POST /expenses/scan`
Purpose: OCR a photo or PDF of a bill into suggested expense fields — **no database write**.
Content type: `multipart/form-data`, field **`receipt`** (JPEG/PNG/WebP/PDF, ≤5 MB).
Engine: `tesseract.js` for images (runs locally, no cloud cost), `pdf-parse` for PDFs (reads embedded text, more accurate).

Response `200`:
```json
{ "suggestion": {
  "title": "Big Bazaar Grocery", "merchant": "Big Bazaar Grocery",
  "amount": 898.28, "date": "2026-08-02",
  "category": "Groceries", "paymentMethod": "Cash",
  "rawText": "...", 
  "confidence": { "amount": true, "date": true, "merchant": true }
} }
```
The amount parser prefers a **labelled total** ("Grand Total", "Amount Payable") over the largest number, so it doesn't grab a subtotal or a single item price. `confidence` flags which fields were actually found so the UI can prompt the user to fill in the rest — every value is a suggestion shown in an editable form before saving.

Errors: `400` unreadable image / scanned (image-only) PDF / wrong file type.

### `POST /expenses/import/preview`
Purpose: parse an uploaded bank statement into suggested expenses — **no database write**.
Content type: `multipart/form-data`, field **`statement`** (`.csv`, `.xls`, `.xlsx`, or text-based `.pdf`, ≤8 MB). Detects standard bank layouts (Date + Narration + Withdrawal/Deposit, or signed Amount columns; PDFs use the running-balance column to separate debits from credits), skips credit rows, and auto-suggests `category`/`paymentMethod` from the narration (SWIGGY → Food & Dining, UPI → UPI, etc.). Scanned/image PDFs are rejected with a clear message.

Response `200`:
```json
{
  "message": "Found 10 debit transactions",
  "data": {
    "transactions": [ { "date": "2026-07-01", "title": "Swiggy-Food order", "description": "UPI-SWIGGY-...", "amount": 450, "category": "Food & Dining", "paymentMethod": "UPI", "tags": ["imported"] } ],
    "skipped": { "credits": 2, "invalid": 0 }
  }
}
```
Errors: `400` no file / not CSV / no columns detected / no debit rows.

### `POST /expenses/import`
Purpose: bulk-create the reviewed rows.
Body: `{ "expenses": [ ...rows from preview, optionally edited... ] }` (1–1000 items, each validated with the standard expense rules).
Response `201`: `{ "data": { "imported": 10 } }` — also records a `STATEMENT_IMPORTED` activity entry.

### `GET /expenses/dashboard`
Purpose: everything the dashboard needs in one round trip.
Response `200` data shape:
```json
{
  "summary": { "totalSpent": 124500, "totalCount": 60, "monthlySpent": 18240, "monthlyCount": 9,
               "topCategory": { "category": "Food & Dining", "total": 32000 }, "highestExpense": {...} },
  "byCategory": [ { "category": "Food & Dining", "total": 32000, "count": 18 } ],
  "monthlyTrend": [ { "year": 2026, "month": 7, "total": 18240, "count": 9 } ],
  "recent": [ ...5 expenses ],
  "activity": [ { "action": "EXPENSE_CREATED", "createdAt": "..." } ]
}
```

---

## Reports (all 🔒)

### `GET /reports?period=<weekly|monthly|yearly|category|custom>[&from&to]`
Purpose: JSON report for the Reports page. `custom` requires `from` and `to` (ISO dates).

Response `200` data shape:
```json
{
  "report": {
    "periodLabel": "Monthly Report (current month)",
    "range": { "from": "2026-07-01", "to": "2026-07-24" },
    "summary": { "total": 18240, "count": 9, "average": 2026.67, "topCategory": {...} },
    "byCategory": [...],
    "expenses": [...]
  }
}
```

### `GET /reports/export?period=...&format=<csv|pdf>[&from&to]`
Purpose: file download.
- `csv` → `text/csv`, RFC-4180, Excel-formula-injection-safe, `Content-Disposition: attachment`.
- `pdf` → `application/pdf` streamed by PDFKit (header, summary, category breakdown, expense table).

Errors: `400` invalid period/format/dates.

---

## Users (all 🔒)

### `PUT /users/profile`
Body (any subset): `{ "name", "currency" (3-letter ISO), "monthlyBudget" (≥0), "budgetMode" ("income"|"fixed"), "avatarColor" (#rrggbb) }`
`budgetMode: "income"` (default) makes the monthly budget follow actual recorded income; `"fixed"` always uses `monthlyBudget`.
Response `200`: updated user.

### `PUT /users/password`
Body: `{ "currentPassword": "...", "newPassword": "..." }` (new password must meet the policy).
Response `200`. Errors: `401` wrong current password · `400` weak new password.

### `GET /users/activity?limit=15`
Response `200`: `{ "data": { "activity": [ { "action": "USER_LOGIN", "detail": {}, "createdAt": "..." } ] } }` (max 50).

---

## Versioning & conventions

- URL versioning (`/api/v1`) — breaking changes ship as `/api/v2` alongside v1.
- Plural nouns for resources; sub-resources for owned entities (`/expenses/:id/receipt`).
- `PUT` used for partial updates in v1 (documented; a v2 could switch to `PATCH` semantics).
- All list endpoints paginate; all IDs are Mongo ObjectIds validated with `isMongoId`.
