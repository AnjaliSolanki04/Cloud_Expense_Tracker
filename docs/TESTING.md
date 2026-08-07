# Testing — CloudLedger

Test strategy: **API tests via Postman + smoke script**, **structured manual test cases** for UI/UX, and checklists for responsive, browser, performance, and security testing. (A Jest/Supertest suite with `mongodb-memory-server` is the documented next step; for this project the Postman collection is the executable API test suite.)

## 1. Smoke test (5 minutes, run before every release)

| # | Step | Expected |
|---|---|---|
| S1 | `GET /api/health` | 200, `success:true` |
| S2 | Register new user | 201 + token; redirected to dashboard |
| S3 | Add expense with receipt | 201; toast; receipt preview visible |
| S4 | Dashboard | Cards + 3 charts render with the new expense |
| S5 | Export monthly PDF | File downloads and opens |
| S6 | Logout → open `/dashboard` | Redirected to `/login` |

## 2. API test cases (mirrored in the Postman collection)

### Auth
| ID | Case | Input | Expected |
|---|---|---|---|
| A01 | Register happy path | valid name/email/strong password | 201, token + user, no `password` field in response |
| A02 | Register duplicate email | existing email | 409 |
| A03 | Register weak password | `abc123` | 400 with field error on `password` |
| A04 | Register invalid email | `not-an-email` | 400 |
| A05 | Login happy path | valid creds | 200 + token |
| A06 | Login wrong password | valid email, bad password | 401, message identical to A07 |
| A07 | Login unknown email | unregistered email | 401, message identical to A06 |
| A08 | `/auth/me` without token | — | 401 |
| A09 | `/auth/me` malformed token | `Bearer abc` | 401 |
| A10 | Rate limit | 21 failed logins | 429 |

### Expenses
| ID | Case | Expected |
|---|---|---|
| E01 | Create minimal valid expense | 201 |
| E02 | Create with receipt (jpg 200KB) | 201, `receipt.url` present and fetchable |
| E03 | Amount = 0 | 400 |
| E04 | Amount = 0.01 (boundary) | 201 |
| E05 | Amount = 10,000,000 (boundary) | 201; 10,000,000.01 → 400 |
| E06 | Title 1 char / 101 chars | 400; 2 and 100 chars → 201 |
| E07 | Invalid category | 400 |
| E08 | 11 tags | 400 |
| E09 | Receipt .exe / .svg | 400 (MIME rejected) |
| E10 | Receipt 6 MB | 400 "File too large" |
| E11 | Get someone else's expense id | 404 |
| E12 | Get malformed id `abc` | 400 |
| E13 | List pagination `page=2&limit=5` | correct meta counts, no overlap with page 1 |
| E14 | Search `lunch` | only matching expenses |
| E15 | Combined filters (category+dates+amount range) | intersection, not union |
| E16 | Update partial (`amount` only) | 200, other fields unchanged |
| E17 | Delete | 200; subsequent GET → 404; S3 object gone |
| E18 | Replace receipt | old URL 403/404 after expiry of old object, new URL works |
| E19 | No token on any expense route | 401 |

### Reports
| ID | Case | Expected |
|---|---|---|
| R01 | `period=monthly` JSON | totals equal sum of listed expenses |
| R02 | `period=custom` without dates | 400 |
| R03 | CSV export | header row + N data rows; opens in Excel; cell starting `=SUM` is escaped with `'` |
| R04 | PDF export | valid PDF; summary matches JSON report |
| R05 | `format=xml` | 400 |

### Users
| ID | Case | Expected |
|---|---|---|
| U01 | Update profile name | 200, reflected in `/auth/me` |
| U02 | Currency `INRX` | 400 |
| U03 | Change password wrong current | 401 |
| U04 | Change password then login with new | 200; old password → 401 |

## 3. UI manual test cases

| ID | Screen | Case | Expected |
|---|---|---|---|
| UI01 | Landing | All sections render; FAQ expands; CTA → /register | ✔ |
| UI02 | Register | Password checklist updates live; mismatch confirm blocks | inline error |
| UI03 | Login | Bad creds | toast with server message, no crash |
| UI04 | Dashboard | New account (no data) | empty states, no NaN/undefined anywhere |
| UI05 | Add expense | Submit empty form | inline field errors, no API call |
| UI06 | Add expense | Attach image | preview thumbnail + size shown; progress bar during upload |
| UI07 | Expenses | Type in search | results update after ~400 ms pause, not per keystroke (check Network tab) |
| UI08 | Expenses | Clear filters | full list restored, page reset to 1 |
| UI09 | Details | Expense with PDF receipt | 📄 link opens PDF in new tab |
| UI10 | Details | Delete → confirm modal → Escape key | modal closes, nothing deleted |
| UI11 | Theme | Toggle dark, reload | preference persisted; charts readable in both themes |
| UI12 | Session | Delete token in devtools, click any nav | redirect to login + "session expired" toast |
| UI13 | 404 | Visit `/nope` | branded 404 with working links |

## 4. Responsive testing checklist

Viewports: 360×740 (small phone), 390×844 (iPhone), 768×1024 (tablet), 1280×800, 1920×1080.

- [ ] Landing hero/text scales; no horizontal scroll at 360 px
- [ ] Navbar collapses to hamburger < 768 px; menu opens/closes
- [ ] App sidebar becomes a drawer < 1024 px; backdrop closes it
- [ ] Expense table scrolls horizontally inside its card, never the page
- [ ] Forms stack to one column on mobile; touch targets ≥ 40 px
- [ ] Charts resize without overflowing their cards

## 5. Browser compatibility

Test matrix: Chrome, Edge, Firefox, Safari (or iOS Safari). Verify: layout, date inputs, file picker, CSV/PDF downloads, localStorage persistence, dark-mode `prefers-color-scheme` pickup.

## 6. Performance checks

- [ ] Lighthouse (mobile) on Landing: Performance ≥ 85, no console errors
- [ ] `npm run build` bundle: react and chart vendor chunks split (see vite.config)
- [ ] Expense list with 100+ records: pagination keeps payloads ≤ ~50 KB
- [ ] Dashboard = exactly **one** API request (Network tab)
- [ ] Images (receipts) load lazily from S3, not through the API

## 7. Security testing (manual)

| Test | Expected |
|---|---|
| Direct S3 object URL without signature | AccessDenied |
| Expired presigned URL (wait > 1 h) | AccessDenied |
| `{"email": {"$gt": ""}, "password": {"$gt": ""}}` to /auth/login | 400 validation error, not 200 |
| `<script>alert(1)</script>` as expense title | Stored, but rendered as text everywhere (no alert) |
| Other user's expense id in URL | 404 |
| 21 failed logins | 429 with Retry-After semantics |
| Response headers | `x-powered-by` absent, HSTS/nosniff present |

## 8. Regression pack

After ANY backend change run: S1–S6 smoke + A01/A05/E02/E11/E17/R03/R04.
After ANY frontend change run: S2–S6 + UI05–UI08 + UI11.

## 9. Bug report template

```markdown
**ID:** BUG-YYYYMMDD-nn
**Title:** Short, specific summary
**Environment:** prod | local · browser+version · viewport
**Severity:** Blocker / Major / Minor / Cosmetic
**Steps to reproduce:** 1. … 2. … 3. …
**Expected:** …
**Actual:** … (screenshot / response body)
**Notes:** console errors, request id, first-seen version
```

### Example (found & fixed during development)
> **BUG-20260724-01 · Major** — Replacing a receipt deleted the old S3 object *before* uploading the new one; an upload failure left the expense with no receipt at all. **Fix:** upload new → update DB → delete old (see `expenseService.attachReceipt`). **Regression test:** E18.

## 10. Postman collection

Import [`postman/CloudLedger.postman_collection.json`](../postman/CloudLedger.postman_collection.json). It contains every endpoint, organised by folder, with:
- a collection variable `{{baseUrl}}` (defaults to `http://localhost:5000/api/v1`),
- an auto-auth script: the **Login** request saves `{{token}}` to collection variables, and all protected requests inherit `Bearer {{token}}`,
- example bodies for happy-path and failure cases.
