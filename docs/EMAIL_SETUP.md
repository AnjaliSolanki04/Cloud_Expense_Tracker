# Email Setup — Password Reset via Gmail SMTP

CloudLedger sends one kind of email: the **password-reset link**. This guide sets that up in about 5 minutes, for free.

> **You can skip this entirely.** Without SMTP configured, the app prints the reset link to the backend console (and shows it on screen in development), so the forgot-password flow is fully testable. Configure email when you want real delivery — e.g. before showing the project to someone.

## Why an "App Password" and not your Gmail password

Google blocks normal password logins from apps. Instead you generate a 16-character **App Password** that works only for mail sending and can be revoked at any time without changing your real password. Your actual Gmail password is never stored anywhere in this project.

## Step 1 — Turn on 2-Step Verification

App Passwords only exist once 2-Step Verification is on.

1. Go to [myaccount.google.com/security](https://myaccount.google.com/security).
2. Under "How you sign in to Google", click **2-Step Verification** and complete the setup (phone number or authenticator app).

## Step 2 — Create the App Password

1. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
   (If it says the option isn't available, 2-Step Verification isn't fully on yet — redo Step 1.)
2. App name: type `CloudLedger` → **Create**.
3. Google shows a **16-character password** like `abcd efgh ijkl mnop`.
4. Copy it. **Remove the spaces** when pasting into `.env` → `abcdefghijklmnop`.

This is shown once, so paste it straight into your `.env`.

## Step 3 — Fill in `backend/.env`

```bash
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your16charapppass
SMTP_FROM=CloudLedger <your-email@gmail.com>
APP_URL=http://localhost:5173
```

`APP_URL` must point at your **frontend**, because that's where the reset link takes the user. In production set it to your Vercel URL.

Restart the backend after editing `.env`.

## Step 4 — Test it

1. Go to the login page → **Forgot password?**
2. Enter your registered email → **Send reset link**.
3. Check your inbox (and spam folder on the first send).
4. Click the link → set a new password → you're logged straight in.

Backend logs confirm delivery:
```
[INFO] Password reset email sent to you@example.com
```

## Security notes

| Concern | How it's handled |
|---|---|
| Token theft from the database | Only the **SHA-256 hash** of the token is stored; the raw token exists solely in the email |
| Link reuse | Single-use — the token is cleared the moment it's consumed |
| Old links lingering in an inbox | Expire after 60 minutes (`RESET_TOKEN_TTL_MINUTES`) |
| Email enumeration | The endpoint returns the same message for registered and unregistered emails |
| Reset-spam / brute force | Rate limited (20 requests / 15 min / IP), same limiter as login |
| Credentials in git | `.env` is gitignored; only `.env.example` with blanks is committed |

## Troubleshooting

| Problem | Fix |
|---|---|
| `Invalid login: 535-5.7.8 Username and Password not accepted` | You used your real Gmail password — generate an App Password (Step 2) |
| App Passwords page unavailable | 2-Step Verification isn't enabled, or it's a Workspace account where the admin disabled it |
| No email arrives, no error in logs | Check spam; confirm `SMTP_USER` is the full address including `@gmail.com` |
| Reset link opens a "link is incomplete" page | `APP_URL` is wrong — it must be the frontend origin, not the API |
| Works locally, not on Render | Add all `SMTP_*` vars **and** `APP_URL` (your Vercel URL) in the Render dashboard, then redeploy |

## Using a different provider

Any SMTP service works — just change the host/port:

| Provider | Host | Port |
|---|---|---|
| Gmail | `smtp.gmail.com` | 587 |
| Outlook | `smtp-mail.outlook.com` | 587 |
| Brevo (free tier) | `smtp-relay.brevo.com` | 587 |
| Mailtrap (testing — captures mail, never delivers) | `sandbox.smtp.mailtrap.io` | 2525 |

For a production SaaS you'd move to a dedicated provider (SendGrid, AWS SES, Resend) for deliverability and sending limits — Gmail caps at ~500 emails/day.
