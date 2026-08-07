# System Design — CloudLedger

## 1. Layered architecture

CloudLedger uses a strict six-layer design. Each layer only talks to the layer directly below it, which keeps concerns separated and every piece independently testable and replaceable.

```mermaid
flowchart TD
    P[Presentation Layer<br/>React pages & components] --> B[Business Layer<br/>Express controllers]
    B --> S[Service Layer<br/>authService · expenseService · reportService · storageService]
    S --> R[Repository Layer<br/>userRepository · expenseRepository · activityRepository]
    R --> D[(Database Layer<br/>MongoDB Atlas via Mongoose)]
    S --> C[(Cloud Storage Layer<br/>AWS S3 via SDK v3)]
```

| Layer | Location | Responsibility | Never does |
|---|---|---|---|
| Presentation | `frontend/src` | Render UI, collect input, call API via Axios | Business rules, direct DB access |
| Business (controllers) | `backend/src/controllers` | Map HTTP ⇄ service calls, shape responses | Queries, S3 calls, validation logic |
| Service | `backend/src/services` | Business rules, orchestration, side effects | Touch `req`/`res`, raw Mongoose |
| Repository | `backend/src/repositories` | All database queries, always user-scoped | Business decisions, HTTP concerns |
| Database | MongoDB Atlas | Persistence, indexes, TTL | — |
| Cloud storage | AWS S3 | Receipt objects, encryption at rest | — |

**Why this matters:** when a bug says "amounts filter wrong", you know it's in exactly one file (`expenseRepository.buildFilter`). When you swap MongoDB for Postgres, only `repositories/` changes. This is the Dependency Rule from clean architecture applied pragmatically.

## 2. Request lifecycle (every API call)

```mermaid
sequenceDiagram
    participant B as Browser
    participant RC as React component
    participant AX as Axios client
    participant EX as Express route
    participant MW as Middleware chain
    participant CT as Controller
    participant SV as Service
    participant RP as Repository
    participant DB as MongoDB

    B->>RC: user action (click / submit)
    RC->>AX: expenseApi.create(payload)
    AX->>AX: interceptor attaches JWT
    AX->>EX: POST /api/v1/expenses
    EX->>MW: helmet → cors → morgan → json → rate-limit
    MW->>MW: auth (verify JWT, load user)
    MW->>MW: multer (if multipart) → validator rules → validate
    MW->>CT: req.user + validated req.body
    CT->>SV: expenseService.create(userId, payload, file)
    SV->>RP: expenseRepository.create(...)
    RP->>DB: insertOne (Mongoose)
    DB-->>RP: document
    RP-->>SV: document
    SV-->>CT: expense JSON (+ presigned receipt URL)
    CT-->>AX: 201 { success, message, data }
    AX-->>RC: resolved promise
    RC->>B: UI updates (toast + navigation)
```

Failure at ANY stage short-circuits into the **global error handler**, which converts the error into the same `{ success:false, message, errors? }` envelope. The frontend interceptor normalises this, so components handle one error shape.

## 3. AWS receipt-upload workflow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as React (ExpenseForm)
    participant API as Express + Multer
    participant S3 as Amazon S3
    participant DB as MongoDB

    U->>FE: selects receipt (validated: type + ≤5MB)
    FE->>API: multipart/form-data (progress bar via onUploadProgress)
    API->>API: Multer memoryStorage → MIME allow-list → size limit
    API->>S3: PutObject key=receipts/<userId>/<uuid>.<ext>, SSE AES-256
    S3-->>API: 200 OK
    API->>DB: save expense { receipt: { key, name, mime, size } }
    DB-->>API: saved
    API->>S3: (on read) presign GetObject, expires 1h
    API-->>FE: expense + receipt.url
    FE->>U: preview/download via presigned URL
```

**Why each step exists**

| Step | Reason |
|---|---|
| Client-side validation | Instant feedback; saves a wasted round trip |
| Multer memoryStorage | No temp files on an ephemeral host; nothing to clean up; no path traversal |
| MIME allow-list + 5 MB cap | Blocks executables/oversized uploads before S3 |
| Server-generated UUID key | User filenames never become paths → no traversal/overwrite attacks |
| `receipts/<userId>/` prefix | Per-user organisation, lifecycle rules, audits |
| SSE AES-256 | Encryption at rest, free, zero code on read path |
| Store the **key**, not a URL | Bucket stays private; URLs are minted fresh per request |
| Presigned URL, 1 h expiry | A leaked link dies quickly; no proxying bytes through the API |
| Upload S3 **before** DB write | If S3 fails we abort — never a DB record pointing at a missing file |

## 4. Data-flow summary by feature

| Feature | Flow |
|---|---|
| Dashboard | 1 API call → 4 parallel aggregations (summary, by-category, monthly trend, recent) + activity feed |
| Live search | Debounced 400 ms → `$text` index search → paginated results |
| Filters | Validated query params → typed MongoDB filter document (never raw user objects) |
| CSV export | Aggregate in range → RFC-4180 CSV (with formula-injection escaping) → `Content-Disposition` download |
| PDF export | Aggregate in range → PDFKit streamed directly into the HTTP response |

## 5. Scalability considerations

- **Stateless API** — JWT means no server-side sessions; Render can scale horizontally behind its load balancer with zero code change.
- **Indexes** — `{user,date}`, `{user,category}`, text index; every hot query is index-backed (see DATABASE_DESIGN.md).
- **Pagination everywhere** — no endpoint returns unbounded lists.
- **Files bypass the app for reads** — presigned URLs make the browser fetch receipts straight from S3; the API never proxies file bytes.
- **Aggregations at the database** — chart data is computed by MongoDB's aggregation pipeline, not in Node.
- **CDN frontend** — Vercel serves the static bundle from edge nodes; the API only handles JSON.

### Bottlenecks & next steps at scale
1. **Atlas M0 (free tier)** → upgrade tier / add read replicas.
2. **Rate-limit store is in-memory** → move to Redis when running multiple API instances.
3. **Presigning on list endpoints** (N async calls) → cache URLs for their lifetime, or presign lazily on detail view only.
4. **Reports for very large ranges** → offload to a queue/worker and email a download link.

## 6. Availability & failure modes

| Failure | Behaviour |
|---|---|
| Atlas unreachable | 503 "Database temporarily unavailable"; server boot fails fast (10 s server selection timeout) |
| S3 unreachable | 502 "Cloud storage temporarily unavailable"; expense create aborts before DB write |
| Unhandled rejection | Logged, graceful shutdown, platform restarts the process |
| Render deploy/SIGTERM | In-flight requests finish; then clean exit |
| Orphaned S3 file (delete race) | Logged with the key for reconciliation; user request still succeeds |
