# MongoDB Atlas Setup

## 1. Create the cluster

1. Sign up / log in at [cloud.mongodb.com](https://cloud.mongodb.com).
2. **Create** → deployment type **M0 Free** → provider/region close to your API (e.g. AWS Mumbai `ap-south-1`).
3. Name the cluster (e.g. `cloudledger`).

## 2. Create the database user

1. **Database Access → Add New Database User**.
2. Auth method: password. Username e.g. `cloudledger_api`; generate a strong password (avoid `@ : /` or URL-encode them later).
3. Role: **Read and write to any database** is fine for the free tier; tighter option: custom role `readWrite@cloudledger`.

## 3. Network access

1. **Network Access → Add IP Address**.
2. Local dev: add your current IP.
3. Render deployment: Render's outbound IPs are dynamic — for a portfolio project use **Allow access from anywhere (0.0.0.0/0)**. This is acceptable because the connection still requires username+password+TLS; for a commercial system you would use VPC peering or static-IP egress instead. Document the trade-off — interviewers ask.

## 4. Get the connection string

**Database → Connect → Drivers → Node.js**, copy the SRV string and add the database name:

```
mongodb+srv://cloudledger_api:<password>@cloudledger.xxxxx.mongodb.net/cloudledger?retryWrites=true&w=majority
```

Set it as `MONGODB_URI` in `backend/.env` (local) and Render env vars (production).

## 5. Indexes

Mongoose builds every index declared in the models (`{user,date}`, `{user,category}`, text index, TTL on activity logs) automatically at startup. Verify under **Atlas → Collections → Indexes** after the first boot + seed.

## 6. Seed demo data

```bash
cd backend
npm run seed
# → demo@cloudledger.app / Demo@1234 with 60 expenses across 6 months
```

## 7. Troubleshooting

| Symptom | Fix |
|---|---|
| `MongooseServerSelectionError` | IP not whitelisted (most common) — Network Access → add your IP |
| `bad auth : Authentication failed` | Wrong password or unescaped special characters — URL-encode or regenerate |
| `querySrv ENOTFOUND` | Typo in the SRV hostname; some corporate/hotel DNS blocks SRV — try another network |
| Connects but writes fail | User has read-only role; grant readWrite |
| Slow first query after idle | M0 free-tier resume; expected on the free cluster |
