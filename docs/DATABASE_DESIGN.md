# Database Design — CloudLedger

## 1. Why MongoDB Atlas

| Reason | Detail |
|---|---|
| Document fit | An expense with optional receipt metadata, variable tags, and nested fields maps naturally to one document — no JOINs needed for the hot path ("this user's expenses"). |
| Managed service | Backups, patching, monitoring, TLS are Atlas's problem, not ours. |
| Aggregation pipeline | Chart data (per-category, per-month) is computed server-side in the DB, close to the data. |
| Free M0 tier | Deployable at zero cost for a portfolio project; upgrade path exists. |
| Schema-with-validation | Mongoose adds typed schemas + validators, keeping "schemaless" from becoming "structureless". |

## 2. Collections

### 2.1 `users`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `_id` | ObjectId | PK | |
| `name` | String | required, 2–60, trimmed | |
| `email` | String | required, **unique index**, lowercase | login identifier |
| `password` | String | required, `select:false` | bcrypt hash (12 rounds), never returned by queries |
| `currency` | String | default `INR` | ISO 4217 display currency |
| `monthlyBudget` | Number | default 0, min 0 | drives dashboard budget meter |
| `avatarColor` | String | hex colour | UI personalisation |
| `createdAt/updatedAt` | Date | auto (timestamps) | |

Example document:
```json
{
  "_id": "665f1a2b3c4d5e6f7a8b9c0d",
  "name": "Demo User",
  "email": "demo@cloudledger.app",
  "password": "$2a$12$K8H...",         
  "currency": "INR",
  "monthlyBudget": 40000,
  "avatarColor": "#4f46e5",
  "createdAt": "2026-07-24T10:00:00Z",
  "updatedAt": "2026-07-24T10:00:00Z"
}
```

### 2.2 `expenses`

| Field | Type | Constraints | Notes |
|---|---|---|---|
| `user` | ObjectId → users | required, indexed | **every query scoped by this** |
| `title` | String | required, 2–100 | |
| `amount` | Number | required, 0.01–10,000,000, rounded to 2dp | |
| `description` | String | ≤500 | |
| `category` | String | enum (13 values) | fixed list keeps analytics meaningful |
| `paymentMethod` | String | enum (7 values) | |
| `date` | Date | required | expense date (≠ createdAt) |
| `notes` | String | ≤1000 | |
| `tags` | [String] | ≤10, lowercase, ≤30 chars each | free-form labels |
| `receipt` | subdocument \| null | see below | |
| `createdAt/updatedAt` | Date | auto | |

`receipt` subdocument:
```json
{
  "key": "receipts/665f1a.../8b6b2d9e-....jpg",
  "originalName": "lunch-bill.jpg",
  "mimeType": "image/jpeg",
  "size": 234567,
  "uploadedAt": "2026-07-24T10:05:00Z"
}
```
> **The S3 object KEY is stored, never a URL.** Presigned URLs are minted at read time so the bucket stays private and links expire.

Example document:
```json
{
  "_id": "665f2b3c...",
  "user": "665f1a2b...",
  "title": "Team lunch",
  "amount": 1450.5,
  "description": "Client meeting lunch",
  "category": "Food & Dining",
  "paymentMethod": "Credit Card",
  "date": "2026-07-20T00:00:00Z",
  "notes": "Reimbursable",
  "tags": ["work", "client"],
  "receipt": { "key": "receipts/665f1a2b/8b6b2d9e.jpg", "originalName": "bill.jpg", "mimeType": "image/jpeg", "size": 234567, "uploadedAt": "2026-07-20T13:10:00Z" },
  "createdAt": "2026-07-20T13:10:00Z",
  "updatedAt": "2026-07-20T13:10:00Z"
}
```

### 2.3 `activitylogs`

Append-only audit trail powering the "Recent activity" feed.

| Field | Type | Notes |
|---|---|---|
| `user` | ObjectId → users | indexed |
| `action` | String enum | e.g. `EXPENSE_CREATED`, `USER_LOGIN`, `REPORT_EXPORTED` |
| `detail` | Object | small payload, e.g. `{ expenseId, title, amount }` |
| `createdAt` | Date | **TTL: auto-deleted after 90 days** |

### 2.4 Categories & reports — why they are NOT collections

- **Categories** are a fixed, code-defined enum (`backend/src/constants`). A collection would add a JOIN-like lookup on every request for data that changes only with a code release. The enum is served to the frontend via `GET /expenses/meta`, so both sides always agree. If per-user custom categories become a requirement, promote them to a collection then (documented migration path in DEVELOPER_GUIDE.md).
- **Reports** are computed on demand from `expenses` via aggregation — storing them would create stale copies of derivable data. The `REPORT_EXPORTED` activity entry records that/when a report was generated.

## 3. Indexes

| Collection | Index | Purpose |
|---|---|---|
| users | `{ email: 1 }` unique | login lookup + uniqueness |
| expenses | `{ user: 1, date: -1 }` | list view, dashboard, reports (the hot query) |
| expenses | `{ user: 1, category: 1 }` | category analytics |
| expenses | text on `title, description, notes, tags` | live search (`$text`) |
| activitylogs | `{ user: 1, createdAt: -1 }` | newest-first feed |
| activitylogs | `{ createdAt: 1 }` TTL 90d | bounded storage |

**Compound-index rationale:** almost every expense query is "this user's expenses, filtered/sorted by date" — the `{user, date}` compound index answers filter + sort in one index scan, avoiding in-memory sorts.

## 4. Relationships

```mermaid
erDiagram
    USER ||--o{ EXPENSE : "owns"
    USER ||--o{ ACTIVITYLOG : "generates"
    EXPENSE ||--o| RECEIPT : "embeds (subdocument)"
```

- **User → Expense:** referenced (`user` field), because expenses are unbounded per user and queried independently.
- **Expense → Receipt:** embedded, because a receipt has no life outside its expense (1:1, always fetched together) — classic embed-vs-reference decision.

## 5. Validation strategy (three layers)

1. **express-validator** (request boundary) — types, ranges, enum membership, sanitisation. Rejects `{"$gt": ""}`-style NoSQL-injection payloads because operators are not valid strings/emails/floats.
2. **Mongoose schema** (persistence boundary) — enums, min/max, maxlength, required. Catches anything a future code path forgets to validate.
3. **MongoDB unique index** (storage boundary) — race-proof email uniqueness (two simultaneous registrations: one gets E11000, translated to HTTP 409).

## 6. Common operations (as implemented)

| Operation | Implementation |
|---|---|
| Paginated list | `find(filter).sort({date:-1,_id:-1}).skip((p-1)*l).limit(l)` + parallel `countDocuments` — `_id` tiebreak keeps pagination stable |
| Dashboard summary | `$group` totals + `$max`, month-scoped `$group`, top-category `$sort+$limit 1` |
| Category chart | `$match(user,range) → $group by category → $sort by total` |
| Monthly trend | `$group by {$year,$month} → $sort` for trailing 6 months |
| Delete expense | `findOneAndDelete({_id, user})` → S3 `DeleteObject` (failure logged, not fatal) |
