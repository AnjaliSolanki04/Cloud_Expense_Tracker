# Architecture — CloudLedger

## 1. Deployment topology

```mermaid
flowchart LR
    subgraph Client
      B[Browser / Mobile browser]
    end
    subgraph Vercel [Vercel — global CDN]
      FE[React SPA<br/>static build]
    end
    subgraph Render [Render — managed Node host]
      API[Express API<br/>stateless]
    end
    subgraph Atlas [MongoDB Atlas]
      DB[(cloudledger DB)]
    end
    subgraph AWS
      S3[(S3 private bucket)]
      IAM[IAM user<br/>least-privilege policy]
    end

    B -->|HTTPS| FE
    B -->|HTTPS JSON + JWT| API
    B -->|HTTPS presigned GET| S3
    API -->|Mongoose / TLS| DB
    API -->|SDK v3, signed requests| S3
    IAM -. credentials .-> API
```

Key property: **receipt bytes never flow through the API on reads.** The API mints a presigned URL; the browser downloads directly from S3. This keeps the API CPU/memory profile flat regardless of file traffic.

## 2. Backend component architecture

```mermaid
flowchart TD
    subgraph Entry
      SV[server.js<br/>bootstrap + process safety]
      APP[app.js<br/>middleware pipeline]
    end
    subgraph Routes
      AR[authRoutes] & ER[expenseRoutes] & RR[reportRoutes] & UR[userRoutes]
    end
    subgraph Middleware
      AUTH[auth JWT] 
      VAL[validators + validate]
      UP[upload Multer]
      RL[rate limiters]
      EH[errorHandler]
    end
    subgraph Controllers
      AC[authController] & EC[expenseController] & RC[reportController] & UC[userController]
    end
    subgraph Services
      AS[authService] & ES[expenseService] & RS[reportService] & US[userService] & SS[storageService]
    end
    subgraph Repositories
      URE[userRepository] & ERE[expenseRepository] & ARE[activityRepository]
    end
    subgraph Models
      UM[User] & EM[Expense] & AM[ActivityLog]
    end

    SV --> APP --> Routes
    Routes --> Middleware --> Controllers --> Services --> Repositories --> Models
    ES --> SS
    RS --> ERE
    AS --> URE
```

### Middleware pipeline order (deliberate)

```
helmet → cors → morgan → express.json(1mb) → health check → rate limit
→ /api/v1 routes → [per-route: auth → multer → validators → validate → controller]
→ notFound (404) → errorHandler (last)
```

- `helmet` first: security headers even on errors.
- `express.json` before routes: bodies must be parsed for validators.
- `auth` before `multer`: no anonymous uploads consuming memory.
- `multer` before validators: multipart fields must exist on `req.body` to validate.
- `errorHandler` last: Express only reaches 4-arg middleware via `next(err)`.

## 3. Frontend architecture

```mermaid
flowchart TD
    MAIN[main.jsx<br/>providers] --> APPX[App.jsx<br/>route table]
    subgraph Contexts
      TH[ThemeContext<br/>dark/light on html.class]
      TO[ToastContext<br/>global notifications]
      AU[AuthContext<br/>session + 401 handling]
    end
    subgraph Layouts
      PL[PublicLayout<br/>Navbar+Footer]
      AL[AppLayout<br/>Sidebar+Topbar]
      PR[ProtectedRoute<br/>guard]
    end
    subgraph API
      CL[client.js<br/>Axios + interceptors]
      EP[endpoints.js<br/>one fn per endpoint]
    end
    MAIN --> Contexts
    APPX --> Layouts
    Layouts --> Pages
    Pages --> EP --> CL
```

Design rules:
- **Components never build URLs** — only `endpoints.js` knows API paths.
- **One error shape** — the Axios interceptor normalises all failures to `{ status, message, errors }`.
- **Session restore** — on load, a stored token triggers `/auth/me`; invalid tokens self-clean.
- **Global 401 funnel** — the interceptor fires `auth:logout`; AuthContext handles it once for the whole app.
- **Charts registered once** — `chartSetup.js` registers only the Chart.js pieces used (tree-shaking friendly).

## 4. Authentication flow

```mermaid
sequenceDiagram
    participant U as User
    participant FE as React
    participant API as Express
    participant DB as MongoDB

    Note over U,DB: Registration
    U->>FE: name, email, password
    FE->>API: POST /auth/register
    API->>API: express-validator (email, password policy)
    API->>DB: check email uniqueness
    API->>DB: save user (pre-save hook bcrypt-hashes, 12 rounds)
    API->>API: sign JWT { sub: userId }, 7d expiry
    API-->>FE: 201 { token, user }
    FE->>FE: store token (localStorage) → redirect to dashboard

    Note over U,DB: Login
    U->>FE: email, password
    FE->>API: POST /auth/login (rate-limited: 20/15min)
    API->>DB: find user + select('+password')
    API->>API: bcrypt.compare
    API-->>FE: 200 { token, user } — or identical "Invalid email or password"

    Note over U,DB: Protected request
    FE->>API: Authorization: Bearer <token>
    API->>API: jwt.verify(signature + expiry)
    API->>DB: load fresh user (deleted account ⇒ 401)
    API-->>FE: resource
```

Why each step:
- **bcrypt in a model hook** — no code path can save a plain-text password.
- **`select:false` on the hash** — it can never leak via a forgotten query/populate.
- **Identical login error** — prevents email enumeration.
- **Minimal JWT payload (`sub` only)** — profile data can't go stale inside tokens.
- **Fresh user load per request** — instant lockout for deleted accounts.

### Trade-off note: JWT in localStorage
Simple and deployable across two domains (Vercel + Render) without cookie/CSRF machinery, at the cost of XSS exposure. Mitigations: React escapes output by default, Helmet CSP, no `dangerouslySetInnerHTML`, strict input validation. A future hardening step is httpOnly-cookie refresh tokens (see SECURITY.md).

## 5. Error-handling architecture

```mermaid
flowchart TD
    E1[Mongoose ValidationError] --> EH
    E2[CastError bad ObjectId] --> EH
    E3[Duplicate key 11000] --> EH
    E4[MulterError size/type] --> EH
    E5[AWS SDK error \$metadata] --> EH
    E6[ApiError thrown by services] --> EH
    E7[Unknown/programmer error] --> EH
    EH{errorHandler}
    EH -->|operational| R1[4xx/503 clean message + field errors]
    EH -->|unknown| R2[500 generic message<br/>stack logged server-side only]
```

One exit point means: consistent envelope, no leaked internals, and friendly UI messages (the frontend surfaces `message` in a toast and field `errors` inline).

## 6. Design principles applied

| Principle | Where |
|---|---|
| Single Responsibility | Each controller/service/repository owns one concern |
| Open/Closed | New report period = one new case in `resolveRange`; no other file changes |
| Dependency direction | HTTP → service → repository; lower layers never import upward |
| DRY | Shared envelope helpers, one ExpenseForm for add+edit, constants defined once |
| Fail fast | `env.assertRequired()` crashes a misconfigured deployment at boot |
| Least privilege | IAM policy = 3 actions on 1 bucket prefix; DB user scoped to one database |
