# AWS Setup — S3 + IAM (least privilege)

This guide creates the receipt storage used by CloudLedger: one **private S3 bucket** and one **IAM user** whose only power is to read/write/delete objects in that bucket.

## 1. Create the S3 bucket

1. Sign in to the [AWS Console](https://console.aws.amazon.com/) → **S3** → **Create bucket**.
2. **Bucket name:** globally unique, e.g. `cloudledger-receipts-anjali-2026`.
3. **Region:** pick one close to your API host (e.g. `ap-south-1` Mumbai). Note it — it goes in `AWS_REGION`.
4. **Block Public Access:** leave **ALL FOUR options ON** (this is the default). ✅ The bucket must be private; receipts are financial documents.
5. **Bucket Versioning:** optional (ON gives accidental-delete recovery at extra storage cost).
6. **Default encryption:** SSE-S3 (AES-256) — the app also sets it explicitly per object.
7. Create the bucket.

### 1.1 CORS configuration (required)

The browser fetches receipts directly from S3 via presigned URLs, so S3 must allow GETs from your frontend origins. Bucket → **Permissions → CORS** → paste:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET"],
    "AllowedOrigins": ["http://localhost:5173", "https://your-app.vercel.app"],
    "ExposeHeaders": [],
    "MaxAgeSeconds": 3000
  }
]
```

> Only `GET` is allowed from browsers — uploads always go through the API, which enforces auth, type, and size rules.

## 2. Create the IAM policy (least privilege)

IAM → **Policies** → **Create policy** → JSON:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "CloudLedgerReceiptObjects",
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
      "Resource": "arn:aws:s3:::cloudledger-receipts-anjali-2026/receipts/*"
    }
  ]
}
```

Name it `CloudLedgerS3ReceiptAccess`.

**Why this shape:**
- Only 3 actions — no `s3:*`, no `ListBucket`, no bucket-level admin.
- Scoped to the `receipts/*` prefix of ONE bucket — a leaked key cannot touch anything else in the account.
- No console access, no other AWS services.

## 3. Create the IAM user

1. IAM → **Users** → **Create user** → name `cloudledger-api`.
2. **Do NOT enable console access** (programmatic only).
3. Attach the `CloudLedgerS3ReceiptAccess` policy directly.
4. After creation: **Security credentials → Create access key → Application running outside AWS**.
5. Copy the **Access key ID** and **Secret access key** — the secret is shown once.

Put them in the backend environment:

```
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...
S3_BUCKET_NAME=cloudledger-receipts-anjali-2026
```

> ⚠️ Never commit these. Locally they live in `backend/.env` (gitignored); in production they are Render environment variables.

## 4. How the app uses S3 (recap)

| Operation | SDK call | Notes |
|---|---|---|
| Upload | `PutObjectCommand` | key `receipts/<userId>/<uuid>.<ext>`, `ServerSideEncryption: AES256`, content type from validated MIME |
| View | `getSignedUrl(GetObjectCommand)` | presigned URL, expires `S3_URL_EXPIRY_SECONDS` (default 1 h) |
| Delete/replace | `DeleteObjectCommand` | replace uploads the new object before deleting the old |

## 5. Verify the setup

```bash
cd backend
node -e "
require('dotenv').config();
const { S3Client, PutObjectCommand } = require('@aws-sdk/client-s3');
const c = new S3Client({ region: process.env.AWS_REGION });
c.send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET_NAME, Key: 'receipts/healthcheck.txt', Body: 'ok' }))
 .then(() => console.log('S3 write OK'))
 .catch((e) => console.error('S3 write FAILED:', e.name, e.message));
"
```

Also verify privacy: open `https://<bucket>.s3.<region>.amazonaws.com/receipts/healthcheck.txt` in a browser — you must get **AccessDenied**.

## 6. Cost & housekeeping

- Free tier: 5 GB storage + 20k GET + 2k PUT per month for 12 months — far above this project's needs.
- Optional lifecycle rule: expire objects under `receipts/` after N days if you want automatic cleanup for the demo.
- Optional: enable S3 server access logging for audits.

## 7. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `AccessDenied` on upload | Policy ARN doesn't match bucket name/prefix; re-check `Resource` string |
| `SignatureDoesNotMatch` | Secret key copied with whitespace; regenerate the access key |
| Presigned URL works then 403 later | URL expired (by design, 1 h) — refresh the page to mint a new one |
| Browser CORS error viewing a receipt | Frontend origin missing from the bucket CORS `AllowedOrigins` |
| `PermanentRedirect` | `AWS_REGION` doesn't match the bucket's region |
