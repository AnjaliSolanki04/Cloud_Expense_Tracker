# Project Overview — CloudLedger

## 1. Business context

A startup currently tracks personal and company expenses in shared Excel sheets. This causes:

- **Lost receipts** — paper receipts and email attachments scattered everywhere.
- **No access control** — anyone with the file sees everyone's data; one bad edit corrupts history.
- **No insight** — building a "spend by category this quarter" view means an hour of pivot tables.
- **No audit trail** — nobody knows who changed what, when.

CloudLedger replaces the spreadsheet with a secure, cloud-hosted SaaS-style application.

## 2. Goals

| Goal | How CloudLedger delivers |
|---|---|
| Secure authentication | JWT sessions, bcrypt-hashed passwords, rate-limited auth endpoints |
| Cloud storage | Receipts in a private AWS S3 bucket, encrypted at rest, expiring links |
| Expense categorisation | 13 fixed categories + free-form tags |
| Analytics dashboard | Stat cards + doughnut/bar/line charts + budget meter |
| Report generation | Weekly/monthly/yearly/custom reports with CSV & PDF export |
| Cloud deployment | Vercel (frontend) + Render (API) + Atlas (DB) + S3 (files) |
| Secure architecture | Helmet, CORS allow-list, validation on every input, scoped queries |
| Scalable APIs | Stateless API, indexed queries, pagination, aggregation pipelines |

## 3. Scope

### In scope (v1.0)
- Individual user accounts (register / login / profile / password change)
- Expense CRUD with receipt upload/replace/delete
- Live search, filtering, sorting, pagination
- Dashboard analytics and activity feed
- Report generation and CSV/PDF export
- Dark/light theme, fully responsive UI
- Complete documentation + Postman collection

### Out of scope (future roadmap)
- Multi-user teams / shared workspaces & approval workflows
- Recurring expenses and reminders
- OCR extraction of amounts from receipt images (AWS Textract)
- Email notifications (budget alerts)
- Refresh-token rotation / OAuth social login
- Multi-currency conversion with live FX rates

## 4. Users & personas

| Persona | Needs |
|---|---|
| **Freelancer Priya** | Log expenses on her phone, attach receipts, send a monthly PDF to her accountant |
| **Founder Arjun** | See burn by category, export CSV into the company's finance sheet |
| **Student Anjali** | Track a monthly budget and stop overspending on food delivery |

## 5. Success criteria

1. A new user can register, add an expense with a receipt, and see it on the dashboard in **under 2 minutes**.
2. All API inputs are validated; no endpoint returns a stack trace to the client.
3. Receipts are never publicly reachable — verified by attempting a direct S3 URL.
4. The app deploys from a clean clone using only the documented environment variables.

## 6. High-level module map

```mermaid
mindmap
  root((CloudLedger))
    Frontend
      Marketing pages
      Auth pages
      Dashboard
      Expense module
      Reports
      Profile & Settings
    Backend API
      Auth service
      Expense service
      Storage service S3
      Report service
      User service
      Activity log
    Cloud
      MongoDB Atlas
      AWS S3 and IAM
      Vercel
      Render
```
