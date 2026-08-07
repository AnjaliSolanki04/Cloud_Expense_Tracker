# File Structure — Every Folder Explained

```
Cloud_Expense_Tracker/
├── README.md                 # Entry point: features, quick start, doc index
├── docs/                     # All project documentation (this folder)
├── postman/                  # Importable Postman API collection
├── backend/                  # Node.js + Express REST API
│   ├── server.js             # Process entry: env load → DB connect → listen → shutdown hooks
│   ├── package.json
│   ├── .env.example          # Template for secrets (never commit real .env)
│   ├── tests/
│   │   └── smoke.test.js     # Dependency-free API smoke script (node tests/smoke.test.js)
│   └── src/
│       ├── app.js            # Express assembly: middleware pipeline + routes + error handling
│       ├── config/           # All external-world configuration
│       │   ├── env.js        #   validated access to process.env (fail-fast in prod)
│       │   ├── db.js         #   Mongoose/Atlas connection
│       │   └── s3.js         #   shared AWS SDK v3 S3 client
│       ├── constants/        # Domain enums (categories, payment methods, MIME allow-list)
│       ├── routes/           # URL surface → middleware chains → controllers (no logic)
│       ├── middleware/       # Cross-cutting request concerns
│       │   ├── auth.js       #   JWT verify + user load → req.user
│       │   ├── validate.js   #   express-validator result → 400 with field errors
│       │   ├── upload.js     #   Multer memory storage + MIME/size rules
│       │   ├── rateLimiter.js#   general + strict auth limiters
│       │   ├── notFound.js   #   404 for unmatched routes
│       │   └── errorHandler.js#  single exit point for every failure
│       ├── validators/       # express-validator rule chains per resource
│       ├── controllers/      # HTTP adapters: extract input → call service → shape response
│       ├── services/         # Business logic & orchestration (no req/res, no Mongoose)
│       │   └── storageService.js # the ONLY module that talks to S3
│       ├── repositories/     # The ONLY modules that touch Mongoose models; always user-scoped
│       ├── models/           # Mongoose schemas + indexes + hooks (User, Expense, ActivityLog)
│       ├── utils/            # ApiError, ApiResponse, asyncHandler, logger, csv, pdf builders
│       └── scripts/seed.js   # Demo user + 60 sample expenses
└── frontend/                 # React SPA (Vite)
    ├── index.html            # Shell: fonts, meta, #root
    ├── vite.config.js        # Dev proxy (/api→:5000) + vendor chunk splitting
    ├── tailwind.config.js    # Brand palette, dark-mode class strategy, animations
    ├── vercel.json           # SPA rewrite so deep links work on Vercel
    ├── .env.example          # VITE_API_URL
    └── src/
        ├── main.jsx          # Provider tree: Theme → Toast → Auth → Router
        ├── App.jsx           # Route table (public / auth / protected shells)
        ├── index.css         # Tailwind layers + shared component classes (.card, .input)
        ├── api/
        │   ├── client.js     # Axios instance: JWT attach, error normalise, 401 broadcast
        │   └── endpoints.js  # One function per backend endpoint (components never build URLs)
        ├── context/          # Global state: AuthContext, ThemeContext, ToastContext
        ├── hooks/            # useDebounce (live search), useDocumentTitle
        ├── utils/format.js   # Money/date/bytes formatting, activity labels
        ├── components/
        │   ├── ui/           # Design system: Button, Input, Select, Badge, Modal, Skeleton, Spinner, EmptyState
        │   ├── layout/       # PublicLayout(Navbar/Footer), AppLayout(sidebar/topbar), ProtectedRoute
        │   ├── charts/       # chartSetup (register once) + CategoryPie / MonthlyBar / TrendLine
        │   └── expenses/     # ExpenseForm shared by Add + Edit (validation, receipt, progress)
        └── pages/            # One file per route (16 pages)
```

## Why this layout

- **Monorepo, two apps** — frontend and backend deploy to different platforms but version together; a single PR can change an API and its consumer.
- **Screaming architecture** — folder names state intent (`repositories`, `validators`), so a new engineer can navigate by concept without reading code.
- **One-way dependencies (backend)** — `routes → middleware → controllers → services → repositories → models`. Nothing imports upward; `utils`/`config`/`constants` are shared leaves.
- **Single-owner rules** — S3 is only touched by `storageService`; Mongoose only by `repositories`; `process.env` only by `config/env.js`; URLs only by `endpoints.js`. Grep one file to audit each concern.
- **Pages vs components (frontend)** — pages compose route-level screens; anything used twice lives in `components/`. `ExpenseForm` proves the rule: add & edit share it.
