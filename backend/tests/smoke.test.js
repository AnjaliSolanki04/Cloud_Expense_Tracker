/**
 * Dependency-free API smoke test.
 *
 * Run against a LIVE server (local or deployed):
 *   node tests/smoke.test.js [baseUrl]
 *   e.g.  node tests/smoke.test.js http://localhost:5000
 *
 * Exercises: health, register, me, expense create/list/get/update/delete,
 * report JSON + CSV, validation and auth failures. Exits non-zero on any
 * failure, so it can gate a CI/CD pipeline.
 */
const BASE = (process.argv[2] || 'http://localhost:5000').replace(/\/$/, '');
const API = `${BASE}/api/v1`;

let passed = 0;
let failed = 0;
let token = '';
let expenseId = '';

const log = (ok, name, extra = '') => {
  console.log(`${ok ? '  ✔' : '  ✖'} ${name}${extra ? ` — ${extra}` : ''}`);
  ok ? passed++ : failed++;
};

async function call(method, path, { body, auth = true, raw = false } = {}) {
  const headers = {};
  if (body) headers['Content-Type'] = 'application/json';
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = raw ? await res.text() : await res.json().catch(() => ({}));
  return { status: res.status, body: payload, headers: res.headers };
}

async function main() {
  console.log(`Smoke testing ${BASE}\n`);

  // Health (unversioned)
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json()).catch(() => null);
  log(health?.success === true, 'GET /api/health');

  // Register a throwaway user
  const email = `smoke+${Date.now()}@cloudledger.app`;
  const reg = await call('POST', '/auth/register', {
    auth: false,
    body: { name: 'Smoke Test', email, password: 'Smoke@1234' },
  });
  token = reg.body?.data?.token || '';
  log(reg.status === 201 && !!token, 'POST /auth/register', `status ${reg.status}`);
  log(!JSON.stringify(reg.body).includes('"password"'), 'register response leaks no password hash');

  // Weak password rejected
  const weak = await call('POST', '/auth/register', {
    auth: false,
    body: { name: 'Weak', email: `w${Date.now()}@x.io`, password: 'abc' },
  });
  log(weak.status === 400, 'weak password rejected (400)', `status ${weak.status}`);

  // NoSQL injection attempt rejected
  const inj = await call('POST', '/auth/login', {
    auth: false,
    body: { email: { $gt: '' }, password: { $gt: '' } },
  });
  log(inj.status === 400, 'NoSQL injection login rejected (400)', `status ${inj.status}`);

  // Me
  const me = await call('GET', '/auth/me');
  log(me.status === 200 && me.body?.data?.user?.email === email, 'GET /auth/me');

  // Unauthorized access blocked
  const noAuth = await call('GET', '/expenses', { auth: false });
  log(noAuth.status === 401, 'expenses without token → 401', `status ${noAuth.status}`);

  // Create expense
  const create = await call('POST', '/expenses', {
    body: {
      title: 'Smoke expense',
      amount: 123.45,
      category: 'Other',
      paymentMethod: 'Cash',
      date: '2026-07-20',
      tags: ['smoke'],
    },
  });
  expenseId = create.body?.data?.expense?._id || '';
  log(create.status === 201 && !!expenseId, 'POST /expenses', `status ${create.status}`);

  // Invalid amount rejected
  const badAmount = await call('POST', '/expenses', {
    body: { title: 'Bad', amount: -5, category: 'Other', paymentMethod: 'Cash', date: '2026-07-20' },
  });
  log(badAmount.status === 400, 'negative amount rejected (400)', `status ${badAmount.status}`);

  // List + search
  const list = await call('GET', '/expenses?search=smoke&limit=5');
  log(
    list.status === 200 && Array.isArray(list.body?.data?.expenses) && list.body?.meta?.total >= 1,
    'GET /expenses (search+pagination)'
  );

  // Get by id / foreign-looking id
  const getOne = await call('GET', `/expenses/${expenseId}`);
  log(getOne.status === 200, 'GET /expenses/:id');
  const ghost = await call('GET', '/expenses/64b000000000000000000000');
  log(ghost.status === 404, 'unknown expense id → 404', `status ${ghost.status}`);

  // Update
  const update = await call('PUT', `/expenses/${expenseId}`, { body: { amount: 200 } });
  log(update.status === 200 && update.body?.data?.expense?.amount === 200, 'PUT /expenses/:id');

  // Dashboard
  const dash = await call('GET', '/expenses/dashboard');
  log(dash.status === 200 && dash.body?.data?.summary?.totalCount >= 1, 'GET /expenses/dashboard');

  // Report JSON + CSV
  const report = await call('GET', '/reports?period=monthly');
  log(report.status === 200 && report.body?.data?.report?.summary !== undefined, 'GET /reports?period=monthly');
  const csv = await call('GET', '/reports/export?period=monthly&format=csv', { raw: true });
  log(csv.status === 200 && String(csv.body).startsWith('Date,Title'), 'CSV export');

  // Delete
  const del = await call('DELETE', `/expenses/${expenseId}`);
  log(del.status === 200, 'DELETE /expenses/:id');
  const gone = await call('GET', `/expenses/${expenseId}`);
  log(gone.status === 404, 'deleted expense → 404');

  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\nSmoke test crashed (is the server running?):', err.message);
  process.exit(1);
});
