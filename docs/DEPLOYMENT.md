# Deployment Guide — Vercel + Render + Atlas + S3

```mermaid
flowchart LR
    GH[GitHub repo] -->|auto-deploy on push| V[Vercel<br/>frontend]
    GH -->|auto-deploy on push| R[Render<br/>backend]
    R --> A[(MongoDB Atlas)]
    R --> S[(AWS S3)]
    V -->|VITE_API_URL| R
```

Deploy in this order: **Atlas → S3 → Render (API) → Vercel (frontend)** — each step needs values from the previous one.

## 0. Prerequisites

- Code pushed to a GitHub repository (monorepo with `backend/` and `frontend/`).
- Atlas cluster ready ([MONGODB_SETUP.md](MONGODB_SETUP.md)) and S3 + IAM ready ([AWS_SETUP.md](AWS_SETUP.md)).

## 1. Backend → Render

1. [render.com](https://render.com) → **New → Web Service** → connect the GitHub repo.
2. Settings:
   - **Root Directory:** `backend`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Instance type:** Free (spins down after idle; first request takes ~30 s — mention this in your portfolio README)
   - **Health Check Path:** `/api/health`
3. **Environment variables** (Render dashboard → Environment):

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `MONGODB_URI` | Atlas SRV string |
| `JWT_SECRET` | 64+ random chars (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | `7d` |
| `AWS_REGION` | e.g. `ap-south-1` |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` | IAM user keys |
| `S3_BUCKET_NAME` | your bucket |
| `CORS_ORIGINS` | `https://<your-app>.vercel.app` (add localhost too if you want) |

4. Deploy. Verify: `https://<service>.onrender.com/api/health` returns the health JSON.

> The app validates required env vars at boot (`env.assertRequired`) — a misconfigured deploy fails immediately in the Render logs instead of erroring at runtime.

## 2. Frontend → Vercel

1. [vercel.com](https://vercel.com) → **Add New → Project** → import the repo.
2. Settings:
   - **Root Directory:** `frontend`
   - **Framework Preset:** Vite (auto-detected)
   - Build `npm run build`, output `dist` (defaults)
3. **Environment variable:** `VITE_API_URL = https://<service>.onrender.com` (no trailing slash).
4. Deploy. `frontend/vercel.json` already contains the SPA rewrite (all routes → `index.html`) so deep links like `/expenses/123` work on refresh.

## 3. Close the loop

1. Copy the final Vercel URL into Render's `CORS_ORIGINS` (comma-separate multiple origins) → redeploy backend.
2. Add the Vercel URL to the S3 bucket **CORS AllowedOrigins** (receipt viewing).
3. Smoke test in production:
   - Register a fresh account.
   - Add an expense **with a receipt** → confirm the image renders (this proves S3 + presigning + S3 CORS).
   - Export a PDF and a CSV.
   - Open a wrong URL → branded 404.

## 4. Environment matrix

| Variable | Local | Production |
|---|---|---|
| Backend secrets | `backend/.env` (gitignored) | Render env vars |
| `VITE_API_URL` | empty (Vite proxy → :5000) | Render URL (Vercel env var) |
| CORS | `http://localhost:5173` | Vercel domain |

## 5. CI/CD behaviour

Both platforms redeploy automatically on push to the connected branch. Rollbacks: Vercel keeps every deployment immutable (promote any previous one); Render offers manual rollback to previous deploys.

## 6. Troubleshooting

| Symptom | Fix |
|---|---|
| Frontend loads, API calls fail with CORS error | `CORS_ORIGINS` missing the exact Vercel origin (scheme + host, no trailing slash) |
| 502/timeout on first request | Render free tier cold start — retry after ~30 s |
| `Missing required environment variables` in Render logs | Set the listed vars; redeploy |
| Receipts upload but images don't render | S3 bucket CORS missing the Vercel origin |
| Refreshing `/dashboard` gives 404 on Vercel | `vercel.json` rewrite missing/not deployed |
| Mongo connection fails only in prod | Atlas Network Access doesn't allow Render (use 0.0.0.0/0 for the demo) |
