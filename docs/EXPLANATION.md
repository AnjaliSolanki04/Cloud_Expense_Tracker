# EXPLANATION.md — Technology Choices & Interview Prep

Answers you can give, in your own words, when asked "why did you build it this way?"

## Why React?
Component model fits this UI perfectly — `ExpenseForm` is shared by Add and Edit; `Badge`, `Modal`, and charts are reused everywhere. Declarative rendering means the dashboard just re-renders from fresh state after an API call — no manual DOM surgery. Vite gives instant HMR in dev and a tree-shaken, code-split production bundle. The ecosystem (React Router, react-chartjs-2) covers routing and charts without reinvention.

## Why Node.js?
One language across the stack (shared mental model, e.g. identical validation rules front and back). Node's event loop excels at I/O-bound workloads — this API is almost entirely "await MongoDB / await S3", so a single Node process handles many concurrent requests without thread management. npm has first-class SDKs for everything used here (AWS SDK v3, Mongoose, PDFKit).

## Why Express?
Minimal, unopinionated, and battle-tested. The middleware pipeline IS the architecture: helmet → cors → parsing → rate limit → auth → validation → controller reads like the request lifecycle. Every security and cross-cutting concern is a composable middleware. Alternatives: NestJS adds structure we built ourselves (and shows we understand it); Fastify is faster but Express's ecosystem/familiarity wins for a portfolio project.

## Why MongoDB Atlas?
An expense is a natural document: nested receipt metadata, a variable tag array — one collection, no JOINs on the hot path. The aggregation pipeline computes all chart data server-side (`$group` by category, by month). Atlas removes ops entirely (backups, TLS, monitoring) and the M0 tier is free. Mongoose adds schema validation, hooks (bcrypt on save), and indexes as code. When would I pick SQL instead? Multi-row transactional invariants (double-entry accounting, transfers between accounts).

## Why AWS S3?
Files don't belong in a database (bloats documents/backups, 16 MB BSON cap) or on the API server's disk (Render's filesystem is ephemeral — files vanish on redeploy). S3 gives 11-nines durability, per-object encryption, IAM-scoped access, and **presigned URLs** — the killer feature: the API authorises a download by minting a short-lived signed link, and the bytes flow S3→browser directly, never through my server.

## Why JWT?
The frontend (Vercel) and API (Render) live on different domains — cookie sessions across domains mean CORS+SameSite+CSRF complexity. A Bearer token in the Authorization header is domain-agnostic and **stateless**: any API instance can verify the signature without a session store, so horizontal scaling is free. Trade-offs I can discuss: revocation requires extra machinery (denylist/token versioning); localStorage storage trades CSRF-immunity for XSS-exposure — mitigated by React escaping + CSP, properly fixed with httpOnly refresh tokens.

## Why bcrypt?
Passwords must be hashed with a **deliberately slow**, salted algorithm. SHA-256 is designed to be fast — an attacker with a leaked DB can try billions/sec. bcrypt with 12 rounds costs ~250 ms per attempt, has a built-in per-hash salt (rainbow tables useless), and a tunable cost factor that scales with hardware. The hash lives behind `select:false` and is compared with `bcrypt.compare` (timing-safe).

## Why MVC (and layers beyond it)?
MVC separates *what the app knows* (models) from *how it responds* (controllers) from *what users see* (React views). I extended it with **services** (business rules) and **repositories** (data access) because controllers that query databases become untestable god-files. Concrete payoff: the S3 receipt logic changed twice during development (upload ordering) — only `storageService`/`expenseService` were touched; routes, controllers, and models were untouched.

## Why REST APIs?
Resource-oriented URLs (`/expenses/:id/receipt`) with standard verbs are self-documenting and cacheable; HTTP status codes give error semantics for free; any client (Postman, curl, a future mobile app) can consume it. Versioned at the URL (`/api/v1`) so breaking changes don't break existing clients. GraphQL would earn its complexity with many clients and deeply nested queries — this app has one client and flat resources.

## How does file upload work? (walkthrough)
1. React validates type/size locally and sends `multipart/form-data` via Axios (`onUploadProgress` → progress bar).
2. `auth` middleware verifies the JWT **before** the file is parsed (no anonymous uploads).
3. Multer streams the file into a memory buffer, rejecting wrong MIME types and >5 MB during parsing — nothing is written to disk.
4. `storageService` generates the key `receipts/<userId>/<uuid>.<ext>` (extension from the *validated* MIME, not the filename) and calls `PutObject` with AES-256 encryption.
5. Only after S3 succeeds does the expense (with the S3 **key**, not a URL) get saved to MongoDB.
6. On every read, the API presigns a GET URL valid for 1 hour; the browser fetches the image directly from S3.

## How does authentication work? (walkthrough)
Register: validate → uniqueness check → bcrypt hash (model pre-save hook) → sign JWT `{sub: userId, exp: +7d}` → client stores token. Every protected request: `Authorization: Bearer` → verify signature+expiry → load the user fresh from the DB (deleted user = instant 401) → `req.user` available to controllers. Login failures are rate-limited (20/15 min) and return an identical message for wrong-email vs wrong-password so accounts can't be enumerated. Frontend: one Axios interceptor attaches the token; another catches any 401 and broadcasts a logout event — a single expiry path for the whole app.

## How does cloud storage work? (concepts)
S3 stores immutable **objects** under **keys** in a **bucket** (flat namespace; the `/` in keys is just convention). Access is governed by IAM: my API's IAM user may only `PutObject/GetObject/DeleteObject` under `receipts/*` of one bucket. The bucket blocks all public access; sharing happens via **presigned URLs** — the SDK signs a request with the IAM credentials and an expiry, producing a URL anyone can use *until it expires*. Encryption at rest is SSE-S3 (AES-256), applied per object at upload.

## How does deployment work?
Push to GitHub → Vercel builds `frontend/` (`vite build` → static files on a global CDN with an SPA rewrite) and Render builds `backend/` (`npm install` → `npm start` on a managed Node host with health checks on `/api/health`). Secrets live in each platform's env-var dashboard, never in git. The API is stateless (JWT + external DB + external file store), so Render can restart or scale it freely. Atlas and S3 are always-on managed services. Total infra cost for the portfolio setup: ₹0.

## Common interview questions & answers

**Q: What happens if S3 upload succeeds but the DB write fails?**
An orphaned S3 object (costs fractions of a paisa) but no broken user-visible state — the client gets an error and retries. The reverse order would be worse: a DB record pointing at a missing file breaks the UI. Orphan cleanup: a periodic job listing keys and diffing against DB records (future enhancement).

**Q: How do you prevent one user reading another's data?**
Defence in layers: JWT identifies the caller; every repository method requires `userId` and filters on it; foreign IDs return 404 (not 403) so attackers can't confirm existence. There is deliberately *no* repository method that queries expenses without a user filter.

**Q: How would you scale this 100×?**
API is stateless → add instances behind Render's LB. Move rate limiting to Redis. Atlas → bigger tier + read replicas for the aggregation-heavy dashboard. Cache presigned URLs for their lifetime. Long-range report exports → background queue + email link. Frontend already scales (CDN).

**Q: Why is validation duplicated on client and server?**
Different jobs: client validation is UX (instant feedback, no round trip); server validation is security (the only one that counts — anyone can bypass a browser with curl).

**Q: What's your token expiry strategy?**
7-day access tokens: acceptable UX/risk for this product class. Production hardening: 15-minute access tokens + httpOnly-cookie refresh tokens with rotation, and a token-version claim so a password change invalidates old tokens immediately.

**Q: Race condition on registration — two requests, same email?**
The service-level uniqueness check is a fast-path; the real guarantee is the **unique index** on `email` — the loser gets MongoDB error 11000, which the error handler translates to HTTP 409.

**Q: Why compute analytics in MongoDB instead of Node?**
Shipping 10,000 documents over the wire to sum them in JS wastes bandwidth and memory. `$group` runs where the data lives, uses indexes, and returns exactly the numbers the chart needs.

## Future enhancements (good closing answer)
Refresh-token rotation · receipt OCR with AWS Textract · recurring expenses · budget alert emails (SES) · team workspaces with roles · Redis caching + rate-limit store · Jest/Supertest CI suite with mongodb-memory-server · S3 orphan-cleanup job · PWA offline mode.
