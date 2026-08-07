# Local Setup Guide

## Prerequisites

| Tool | Version | Check |
|---|---|---|
| Node.js | ≥ 18 | `node -v` |
| npm | ≥ 9 | `npm -v` |
| MongoDB | Atlas account (or local `mongod`) | [MONGODB_SETUP.md](MONGODB_SETUP.md) |
| AWS | S3 bucket + IAM keys (optional*) | [AWS_SETUP.md](AWS_SETUP.md) |

\* Without AWS credentials everything works except receipt upload/view (those requests return a friendly 502).

## 1. Clone & install

```bash
git clone <repo-url> cloudledger && cd cloudledger
cd backend && npm install
cd ../frontend && npm install
```

## 2. Configure the backend

```bash
cd backend
cp .env.example .env
```

Edit `.env` — minimum for local dev:

```
MONGODB_URI=mongodb+srv://...          # or mongodb://127.0.0.1:27017/cloudledger
JWT_SECRET=<any long random string>
# AWS_* + S3_BUCKET_NAME if you want receipts
```

Full variable reference: [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).

## 3. Seed demo data (optional but recommended)

```bash
npm run seed
# Demo login: demo@cloudledger.app / Demo@1234 (60 expenses, 6 months)
```

## 4. Run

```bash
# Terminal 1 — API on :5000
cd backend && npm run dev

# Terminal 2 — frontend on :5173 (proxies /api → :5000, so no CORS locally)
cd frontend && npm run dev
```

Open http://localhost:5173.

## 5. Verify

1. `http://localhost:5000/api/health` → health JSON.
2. Log in with the demo account → dashboard shows charts.
3. Add an expense with an image → preview appears (if AWS configured).

## Troubleshooting

| Problem | Fix |
|---|---|
| `EADDRINUSE :5000` | Another process owns the port — kill it or change `PORT` |
| `MongooseServerSelectionError` at boot | Atlas IP whitelist / wrong URI ([MONGODB_SETUP.md](MONGODB_SETUP.md)) |
| Frontend "Network error" | Backend not running, or `VITE_API_URL` set to a wrong value locally (leave it empty for the proxy) |
| Receipt upload → 502 | AWS credentials/bucket missing or wrong ([AWS_SETUP.md](AWS_SETUP.md)) |
| Styles look unstyled | Tailwind needs a restart after config changes: stop and re-run `npm run dev` |
| `npm install` EPERM on Windows/OneDrive | Close editors watching the folder, retry; or move the project outside OneDrive |
