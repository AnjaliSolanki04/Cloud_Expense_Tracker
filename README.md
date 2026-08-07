# ☁️ CloudLedger — Cloud-Based Expense Management System

A production-style, full-stack SaaS expense tracker: **React (Vite) + Tailwind + Chart.js** frontend, **Node.js + Express** layered API, **MongoDB Atlas** database, and **AWS S3** receipt storage — deployed on **Vercel** (frontend) and **Render** (backend).

> Built as a portfolio project to showcase software engineering, cloud, full-stack, QA, and security skills at a professional standard.

---

## ✨ Features

| Area | Highlights |
|---|---|
| **Auth** | Register/login with JWT, bcrypt (12 rounds), rate-limited endpoints, protected routes, **forgot-password with emailed single-use reset links** |
| **Expenses** | Full CRUD · categories · payment methods · tags · notes · validation everywhere |
| **Income** | **Track earnings from 10 sources — your monthly income becomes your spending budget**, with savings rate and income-vs-spending charts |
| **Autopay** | **Scheduled recurring transactions** (weekly→yearly) that post automatically, or queue for confirmation when the amount varies |
| **Bill scanning** | **Photograph a paper bill and the amount, shop, and date are read automatically** (OCR via tesseract.js; PDFs read directly) |
| **Statement import** | Bulk-import CSV / Excel / PDF bank statements with auto-categorisation |
| **Receipts** | Upload to a **private S3 bucket** (AES-256 at rest) · preview · replace · delete · presigned URLs that expire in 1 h · upload progress bar |
| **Search** | Debounced live search + category / payment / date-range / amount-range filters, sorting, pagination |
| **Dashboard** | Stat cards, doughnut/bar/line charts, budget meter, recent expenses, activity feed |
| **Reports** | Weekly / monthly / yearly / custom — exported as designed **PDF** (cover header, KPI cards, category bars, payment split, styled tables, page numbers) or sectioned **CSV** |
| **Multi-currency** | 10 currencies with **live exchange rates** — switching converts every figure, chart, and export; stored data stays untouched |
| **UX** | Dark & light mode, responsive mobile-first design, loading skeletons, toasts, accessible focus states |
| **Security** | Helmet, CORS allow-list, express-validator, file-type/size validation, NoSQL-injection defence, no hardcoded secrets |

## 🏗️ Architecture at a glance

```mermaid
flowchart LR
    U[Browser] -->|HTTPS| FE[React SPA<br/>Vercel CDN]
    FE -->|Axios + JWT| API[Express API<br/>Render]
    API -->|Mongoose| DB[(MongoDB Atlas)]
    API -->|AWS SDK v3| S3[(Amazon S3<br/>private bucket)]
    S3 -.->|presigned URL 1h| FE
```

The API follows a strict layered flow — every request passes through:

```
Route → Middleware (helmet/cors/rate-limit/auth) → Validation → Controller → Service → Repository → MongoDB / S3
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) for the full design.

## 🚀 Quick start (local)

**Prerequisites:** Node 18+, a MongoDB Atlas cluster (or local MongoDB), an AWS S3 bucket + IAM user (optional for receipt features).

```bash
# 1. Backend
cd backend
cp .env.example .env        # fill in MONGODB_URI, JWT_SECRET, AWS keys
npm install
npm run seed                # optional: demo user + 60 sample expenses
npm run dev                 # http://localhost:5000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:5173 (proxies /api to :5000)
```

Demo login after seeding: `demo@cloudledger.app` / `Demo@1234`

## 📚 Documentation

| Doc | Contents |
|---|---|
| [PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) | Business context, goals, scope |
| [SYSTEM_DESIGN.md](docs/SYSTEM_DESIGN.md) | Layers, request lifecycle, data flows |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Component architecture + diagrams |
| [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) | Collections, indexes, example documents |
| [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) | Every endpoint with examples |
| [WORKFLOW.md](docs/WORKFLOW.md) | End-to-end workflows (auth, upload, reports) |
| [AWS_SETUP.md](docs/AWS_SETUP.md) | S3 bucket + IAM least-privilege setup |
| [MONGODB_SETUP.md](docs/MONGODB_SETUP.md) | Atlas cluster setup |
| [EMAIL_SETUP.md](docs/EMAIL_SETUP.md) | Gmail SMTP for password-reset emails |
| [DEPLOYMENT.md](docs/DEPLOYMENT.md) | Vercel + Render + Atlas + S3 deployment |
| [SECURITY.md](docs/SECURITY.md) | Threat model & mitigations |
| [TESTING.md](docs/TESTING.md) | Manual test cases, API tests, bug report template |
| [SETUP.md](docs/SETUP.md) | Detailed local setup & troubleshooting |
| [FILE_STRUCTURE.md](docs/FILE_STRUCTURE.md) | Every folder explained |
| [USER_GUIDE.md](docs/USER_GUIDE.md) | End-user manual |
| [DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md) | Contributing & extending |
| [ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md) | Every env var explained |
| [EXPLANATION.md](docs/EXPLANATION.md) | Interview prep: why each technology |

A ready-to-import Postman collection lives in [`postman/`](postman/CloudLedger.postman_collection.json).

## 🧰 Tech stack

**Frontend:** React 18, Vite 5, React Router 6, Axios, Chart.js 4, Tailwind CSS 3
**Backend:** Node.js 18+, Express 4, Mongoose 8, express-validator, Multer, PDFKit, tesseract.js (OCR), nodemailer, xlsx
**Cloud:** AWS S3 + IAM (SDK v3), MongoDB Atlas, Vercel, Render
**Security:** Helmet, JWT, bcrypt, express-rate-limit, CORS

## 👤 Author

**Anjali Solanki** — designed, architected, and built CloudLedger end to end:
the layered Express API, the React frontend, the AWS S3 integration, and the
full documentation suite in [`docs/`](docs).

## 📄 License

MIT © Anjali Solanki — free to learn from, fork, and build upon. See [LICENSE](LICENSE).
