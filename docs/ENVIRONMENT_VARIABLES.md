# Environment Variables Reference

Secrets live in `backend/.env` locally (gitignored) and in Render/Vercel dashboards in production. `backend/src/config/env.js` is the single module that reads `process.env` — everything else imports from it, and production boot fails fast if a required variable is missing.

## Backend

| Variable | Required (prod) | Default (dev) | Purpose |
|---|---|---|---|
| `NODE_ENV` | yes | `development` | Enables prod behaviour: env assertion, combined logs, no stack traces in responses |
| `PORT` | no | `5000` | HTTP port (Render injects its own) |
| `MONGODB_URI` | **yes** | local mongodb | Atlas SRV connection string, includes the `cloudledger` db name |
| `JWT_SECRET` | **yes** | dev placeholder (rejected in prod) | HMAC key for signing JWTs. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | no | `7d` | Token lifetime (`jsonwebtoken` syntax: `15m`, `12h`, `7d`) |
| `AWS_REGION` | **yes** | `ap-south-1` | Region of the S3 bucket |
| `AWS_ACCESS_KEY_ID` | **yes** | empty | IAM user key (least-privilege policy — see AWS_SETUP.md) |
| `AWS_SECRET_ACCESS_KEY` | **yes** | empty | IAM user secret |
| `S3_BUCKET_NAME` | **yes** | empty | Receipt bucket |
| `S3_URL_EXPIRY_SECONDS` | no | `3600` | Presigned GET URL lifetime (1 h balances usability vs leaked-link risk) |
| `CORS_ORIGINS` | yes | `http://localhost:5173` | Comma-separated browser origins allowed to call the API |
| `MAX_RECEIPT_SIZE_BYTES` | no | `5242880` | Multer file-size cap (5 MB) |

## Frontend

| Variable | Required | Purpose |
|---|---|---|
| `VITE_API_URL` | prod only | Backend base URL (e.g. `https://cloudledger-api.onrender.com`). **Leave empty locally** — the Vite dev proxy forwards `/api` to `:5000`, avoiding CORS entirely. |

> Vite only exposes variables prefixed `VITE_` to the browser bundle — never put secrets in frontend env vars; anything there is public.

## Rules

1. **Never commit `.env`** — only `.env.example` with placeholders.
2. Rotating `JWT_SECRET` invalidates every existing session (all users must log in again) — that's also the emergency kill-switch for leaked tokens.
3. Rotating AWS keys: create the new key on the IAM user, update Render, then delete the old key (zero-downtime rotation).
4. Changing `S3_BUCKET_NAME` orphans previously stored keys — migrate objects first (`aws s3 sync`).
