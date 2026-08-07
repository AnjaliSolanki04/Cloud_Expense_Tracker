# User Guide — CloudLedger

Welcome to CloudLedger! This guide walks you through everything you can do.

## 0. Forgot your password?

On the login page, click **Forgot password?**, enter your email, and you'll receive a link to set a new one. The link works once and expires after 60 minutes. If you don't see the email, check your spam folder.

(For safety, the page shows the same confirmation whether or not that email has an account — so nobody can use it to discover who's registered.)

## 1. Creating your account

1. Open the site and click **Get started free**.
2. Enter your name, email, and a password. The checklist under the password field turns green as you meet each rule (8+ characters, uppercase, lowercase, number).
3. You're signed in automatically and land on your **Dashboard**.

> Trying the demo? Log in with `demo@cloudledger.app` / `Demo@1234` (if the demo data has been seeded).

## 2. The dashboard

Your money at a glance:

- **Cards** — total spend, this month's spend (with budget meter if you set a budget), top category, and your single highest expense.
- **Charts** — a doughnut of spending by category, monthly bars, and a 6-month trend line.
- **Recent expenses** — your five latest entries; click any to open it.
- **Recent activity** — a log of logins, edits, uploads, and exports on your account.
- **Quick actions** — jump straight to *Add expense* or *Reports*.

## 2b. Recording your income

Open **Income** in the sidebar. Add each thing you earn — salary, freelance work, rent received, interest, gifts — with its own source.

**Why this matters:** your budget for the month becomes whatever you actually earned that month. Earn more in a good freelance month and your budget rises automatically; earn less and it tightens. The dashboard then shows what you saved and your savings rate.

Prefer a fixed limit instead? Go to **Profile → How should your monthly budget be set** and choose *Always use the fixed amount*.

## 2c. Scheduling autopays

Open **Autopay** to set up anything that repeats — rent, EMI, subscriptions, or even your salary coming in.

For each one you choose how it behaves on its due date:

- **Post automatically** — best for fixed amounts (Netflix ₹649, rent ₹15,000). The transaction just appears; you do nothing.
- **Confirm first** — best for bills that change every month (electricity, phone). On the due date it appears on your Dashboard as a pending item, where you can **correct the amount** and Confirm, or Skip it.

Rules can repeat weekly, monthly, quarterly, yearly, or fire once. You can pause a rule anytime without deleting its history, and set an optional stop date.

## 3. Adding an expense

### Scanning a paper bill (fastest way)

On **Add Expense**, use the **📷 Scan a bill** card at the top:

1. Tap **Choose photo or PDF** — on a phone this opens the camera directly, so you can photograph the bill.
2. Wait a few seconds while the text is read.
3. The form below fills in automatically: shop name, amount, date, and a guessed category.
4. **Check the values** and fix anything wrong, then save. The photo is also stored as the receipt.

CloudLedger picks the *labelled total* ("Grand Total", "Amount Payable"), not the biggest number, so subtotals and item prices don't get mistaken for the bill total. If something couldn't be read, it says so and asks you to type that field in.

Tips for the best results: good lighting, whole bill in frame, camera roughly straight-on. PDFs from email work even better than photos, since the text is read directly. Scanned/photocopied PDFs that are really just images can't be read — photograph the paper instead.

### Typing it in manually

1. Click **+ Add expense** (sidebar or dashboard).
2. Fill in the required fields: title, amount, category, payment method, date.
3. Optional: description, notes, and up to 10 comma-separated tags (e.g. `work, travel`).
4. **Attach a receipt** (optional): JPEG, PNG, WebP, or PDF up to 5 MB. Images show a preview; a progress bar tracks the upload.
5. Click **Add expense** — you'll land on the expense's detail page.

Your receipt is stored encrypted in Amazon S3. It's never public: the app creates a private link that expires after one hour (just refresh the page for a fresh one).

## 4. Finding expenses

On the **Expenses** page:

- **Search** — type anything; results update as you pause typing. Searches titles, descriptions, notes, and tags.
- **Filters** — click *Filters* to combine category, payment method, date range, and amount range.
- **Sort** — newest/oldest, amount high↔low, or title A–Z.
- **Pages** — 10 per page; use Previous/Next below the table.
- **Clear all filters** resets everything.

## 5. Editing, receipts, and deleting

Open any expense →

- **Edit** — change any field and save.
- **Receipt** — on the edit page you can upload, **replace**, or **delete** the receipt independently of other edits. On the detail page, *Open full size / View PDF* opens the file.
- **Delete** — asks for confirmation; removes the expense **and** its receipt permanently.

## 5b. Importing a bank statement

Instead of typing every expense, import them in bulk:

1. In your bank's netbanking site, download your account statement as **CSV or Excel (.xls/.xlsx)** — or **PDF**, as long as it's a text PDF, not a scanned image — for any date range.
2. In CloudLedger, open **Import Statement** (sidebar) → choose the file → **Read statement**.
3. CloudLedger lists every debit (spending) transaction with an auto-guessed category and payment method — credits/income rows are skipped automatically. Fix any guesses using the dropdowns and untick rows you don't want.
4. Click **Import & view reports** — all selected expenses are created (tagged `#imported`) and you land on the Reports page.

Tip: search `imported` on the Expenses page to see everything that came from statements.

## 6. Reports & exports

On the **Reports** page:

1. Pick a period — weekly (last 7 days), monthly, yearly, or a custom date range.
2. Review the on-screen summary, category breakdown, and expense list.
3. Click **⬇ CSV** or **⬇ PDF** — the file downloads immediately, in your chosen display currency.

**What's in the PDF:** a branded cover header with your name and the period, six summary cards (total spent, total income, net saved, average expense, top category, largest expense), a *"Where your money went"* section with a coloured bar per category, a *"How you paid"* breakdown by payment method, an income section, and a full expense table with a total row — with page numbers throughout.

**What's in the CSV:** the same information in labelled sections (Report info → Summary → Spending by category → Spending by payment method → Income → All expenses), so it's readable as-is and still pastes cleanly into Excel or Sheets.

## 7. Profile & settings

- **Profile** — change your display name, **display currency**, monthly budget (drives the dashboard meter), and avatar colour. Your account activity list lives here too.

### Changing currency

Pick any of 10 currencies (INR, USD, EUR, GBP, AED, AUD, CAD, SGD, JPY, CHF) and **every amount is converted at the live exchange rate** — not just relabelled. ₹1,00,000 becomes about $1,051, and your charts, reports, and PDF/CSV downloads all follow.

Your data itself is always stored in the currency you originally entered, so switching back and forth never changes or loses anything. The Profile page shows the current rate being used. If the rate service is briefly unreachable, CloudLedger uses the last known rate and tells you so.
- **Settings** — switch dark/light mode (also available from the ☀️/🌙 button anywhere) and change your password (you'll need your current one).

## 8. FAQ

**Is my data private?** Yes — every expense is tied to your account; other users can never see it. Receipts live in a private, encrypted bucket.

**Why did a receipt link stop working?** Links expire after 1 hour by design. Reload the page to get a new one.

**I was logged out unexpectedly.** Sessions last 7 days; after that you're asked to log in again.

**Can I get my data out?** Yes — a yearly CSV export contains every expense with all fields.

**What browsers are supported?** Current Chrome, Edge, Firefox, and Safari, on desktop and mobile.
