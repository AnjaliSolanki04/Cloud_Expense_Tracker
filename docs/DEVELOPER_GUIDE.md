# Developer Guide

How to work on CloudLedger without breaking its architecture.

## 1. Golden rules

1. **Respect the layer boundaries.** Controllers never query; services never touch `req/res`; repositories never make business decisions. If you're unsure where code goes: *"is it HTTP?"* → controller/middleware; *"is it a rule?"* → service; *"is it a query?"* → repository.
2. **Every repository method takes `userId` first** and scopes the query with it. No exceptions — this is the multi-tenancy security invariant.
3. **Validate at the boundary.** New endpoint ⇒ new validator chain + `validate` middleware. Never trust `req.body` shapes.
4. **Throw `ApiError`, never raw errors,** for expected failures. Unknown errors deliberately become opaque 500s.
5. **One error envelope, one success envelope.** Use `ApiResponse`; the frontend interceptor depends on it.
6. **Frontend components never build URLs.** Add API functions to `endpoints.js`.
7. **No secrets in code.** New config ⇒ add to `config/env.js`, `.env.example`, and `ENVIRONMENT_VARIABLES.md`.

## 2. Recipe: adding a new endpoint

Example: "mark an expense as reimbursed".

1. **Model** — add `reimbursed: { type: Boolean, default: false }` to `models/Expense.js`.
2. **Validator** — `body('reimbursed').isBoolean()` in `validators/expenseValidators.js`.
3. **Repository** — reuse `updateForUser` (no change needed).
4. **Service** — extend `expenseService.update`, add an activity action if it's an event worth auditing (also extend `ACTIVITY_ACTIONS`).
5. **Route** — if it's a new verb/path: `router.patch('/:id/reimburse', ...)` in `routes/expenseRoutes.js` with the full chain `rules → validate → controller`.
6. **Frontend** — add the function to `api/endpoints.js`, then use it in a page/component.
7. **Docs & tests** — add the endpoint to `API_DOCUMENTATION.md`, a case to `TESTING.md`, and a request to the Postman collection.

## 3. Recipe: adding a page (frontend)

1. Create `src/pages/YourPage.jsx` (use `useDocumentTitle`).
2. Register the route in `App.jsx` — inside the `ProtectedRoute`/`AppLayout` block if it needs auth.
3. Add a sidebar item in `AppLayout.jsx` (or navbar link for public pages).
4. Reuse `ui/` primitives (`card`, `input` classes, `Button`, `Skeleton`) — don't invent new one-off styles.

## 4. Coding standards

- **JS style**: async/await only (no `.then` chains in backend code), early returns over nesting, `const` by default.
- **Naming**: `camelCase` functions/variables, `PascalCase` components/models, `SCREAMING_SNAKE` constants. Files named after their default export.
- **Comments** explain *why* (business rules, security decisions), not *what* the next line does.
- **Errors**: user-facing messages are complete sentences without internals ("Receipt must be 5 MB or smaller", never `ENOENT ...`).
- **Commits**: imperative mood, scoped — `expense: add reimbursed flag`, `docs: update API reference`.

## 5. Data & migrations

Mongoose is schemaless at the storage level, so additive fields (with defaults) need no migration. For breaking changes (rename/retype), write a one-off script in `src/scripts/` (pattern: connect → cursor over collection → bulkWrite → disconnect) and document it in the PR.

**Promoting categories to a collection** (the documented future change): create a `Category` model `{ user, name, icon }`, seed the current enum as global defaults, replace enum validation with an existence check in `expenseValidators`, and expose CRUD under `/categories`. The frontend already fetches categories from `/expenses/meta`, so only that endpoint's implementation changes.

## 6. Debugging

| Symptom | Where to look |
|---|---|
| 400 you didn't expect | The validator chain — check `errors[]` in the response for the failing field |
| 401 loops on the frontend | Token in localStorage vs `JWT_SECRET` mismatch (did you change the secret?) |
| Empty lists that should have data | The repository filter — log `buildFilter`'s output; usually a date range boundary |
| Receipt 502s | Render/local logs — the errorHandler logs the real AWS error name before masking it |
| Chart renders blank | The aggregation result shape — hit `/expenses/dashboard` directly in Postman |

Morgan logs every request in dev (`dev` format); the global error handler logs full stacks for anything unexpected.

## 7. Dependency policy

Prefer the platform (Node ≥18 has `fetch`, `crypto.randomUUID`) and existing deps before adding new ones. Any new dependency must be justified in the PR: what it does, why not hand-rolled, weekly downloads/maintenance status. Security-sensitive areas (auth, file handling) get extra scrutiny.

## 8. Release checklist

- [ ] `npm run build` (frontend) passes with no warnings that matter
- [ ] Smoke pack S1–S6 (TESTING.md) green locally
- [ ] New endpoints documented (API_DOCUMENTATION.md + Postman)
- [ ] New env vars in `.env.example` + ENVIRONMENT_VARIABLES.md + Render dashboard
- [ ] `npm audit` — no new high/critical
