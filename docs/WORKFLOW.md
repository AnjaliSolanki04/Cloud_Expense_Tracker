# Workflows — CloudLedger

End-to-end walkthroughs of every major flow, matching the code exactly.

## 1. Application flow (the big picture)

```mermaid
flowchart TD
    A[User opens website] --> B{Has account?}
    B -->|No| C[Register] --> E[JWT generated + stored]
    B -->|Yes| D[Login] --> E
    E --> F[Dashboard loads<br/>GET /expenses/dashboard]
    F --> G[User adds expense]
    G --> H[Backend validates input]
    H --> I{Receipt attached?}
    I -->|Yes| J[Multer parses file<br/>→ AWS SDK PutObject → S3]
    J --> K[S3 key returned]
    I -->|No| L[Skip storage]
    K --> M[Save expense + receipt key in MongoDB]
    L --> M
    M --> N[201 response with presigned receipt URL]
    N --> O[Toast + navigate to details<br/>dashboard refreshes on next visit]
```

## 2. Registration workflow

1. **UI** (`Register.jsx`): live checklist mirrors the password policy; mismatched confirm blocks submit.
2. **Axios** posts `{name, email, password}` — no token attached (public endpoint).
3. **Rate limiter** (`authLimiter`): 20 attempts / 15 min / IP.
4. **Validation** (`registerRules`): name length, email normalised, password regex trio.
5. **Service** (`authService.register`): duplicate email check → `409` if taken.
6. **Model hook**: `pre('save')` bcrypt-hashes with 12 salt rounds.
7. **JWT signed**: payload `{ sub: userId }`, expiry 7 d.
8. **Activity logged**: `USER_REGISTERED`.
9. **Frontend**: token → localStorage; user → AuthContext; redirect `/dashboard`.

## 3. Login workflow

Same pipeline with two deliberate details:
- The repository query uses `.select('+password')` — the only place the hash is ever read.
- Unknown email and wrong password return the **same** message + status (`401 "Invalid email or password"`), so the endpoint can't be used to enumerate accounts. Successful logins don't count toward the rate limit (`skipSuccessfulRequests`).

## 4. Session restore & expiry

```mermaid
sequenceDiagram
    participant FE as React (AuthContext)
    participant API as Express

    Note over FE: App mounts, token in localStorage
    FE->>API: GET /auth/me (Bearer token)
    alt token valid
        API-->>FE: user → context hydrated, protected routes render
    else token invalid/expired
        API-->>FE: 401
        FE->>FE: interceptor fires "auth:logout" → token cleared → /login + toast
    end
```

Every later 401 (token expires mid-session) funnels through the same event — one logout path, no scattered handling.

## 5. Add-expense workflow (with receipt)

1. `ExpenseForm` validates locally (mirror of server rules) and previews the image.
2. `expenseApi.create` builds `FormData`; `onUploadProgress` drives the progress bar.
3. Route chain: `auth → multer(memory) → createExpenseRules → validate → controller`.
4. Multer enforces MIME allow-list (JPEG/PNG/WebP/PDF) and 5 MB cap **during parsing**.
5. `expenseService.create`:
   - `storageService.uploadReceipt` → `PutObject` with key `receipts/<userId>/<uuid>.<ext>`, `ServerSideEncryption: AES256`.
   - **Order matters**: S3 first, DB second — an S3 failure aborts cleanly with `502` and no orphan DB row.
   - `expenseRepository.create` persists fields + receipt metadata (key, name, mime, size).
   - Activity `EXPENSE_CREATED` recorded.
6. Response includes a fresh presigned `receipt.url` so the UI can show the file immediately.

## 6. View / search / filter workflow

- Typing in search → state update → `useDebounce` (400 ms) → single API call with `?search=`.
- Filters build a validated query string; the repository translates it into a **typed** MongoDB filter (`$text`, `$gte/$lte` on date/amount) — user input never becomes raw query operators.
- Changing any filter resets to page 1. Sorting adds an `_id` tiebreak so pages never overlap.

## 7. Edit & delete workflows

- **Edit fields**: `PUT /expenses/:id` with the changed subset; `findOneAndUpdate({_id, user})` guarantees ownership; `runValidators` keeps schema rules on updates.
- **Replace receipt**: upload new object → update DB → delete old object (in that order; a crash mid-way leaves a recoverable orphan file, never a broken record).
- **Delete expense**: DB row deleted first, then S3 cleanup (failure logged with the key, user's request still succeeds).

## 8. Reports & export workflow

```mermaid
flowchart LR
    A[Pick period] --> B[resolveRange<br/>weekly/monthly/yearly/custom → from,to]
    B --> C[findInRange + byCategory aggregation]
    C --> D{Output}
    D -->|JSON| E[Reports page preview]
    D -->|CSV| F[buildCsv → formula-injection-safe cells → attachment]
    D -->|PDF| G[PDFKit streams doc into response<br/>header → summary → categories → table]
```

The browser download is triggered by fetching a Blob and clicking a temporary object-URL anchor — the JWT rides in the header as usual (no token-in-query-string hacks).

## 9. Profile & password workflow

- Profile update: validated subset → `findByIdAndUpdate(runValidators)` → AuthContext updated in place (topbar avatar recolours instantly).
- Password change: current password verified with bcrypt → new password assigned + `save()` so the hashing hook runs → `PASSWORD_CHANGED` logged.

## 10. Theme workflow

Initial theme = saved preference → else OS `prefers-color-scheme`. Toggle flips the `dark` class on `<html>` (Tailwind `darkMode:'class'`) and persists to localStorage. Charts and all components restyle via CSS classes — no re-render storm.
