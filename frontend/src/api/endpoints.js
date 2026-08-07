/**
 * Typed-ish API surface - every backend endpoint has exactly one function
 * here, so components never build URLs by hand.
 */
import client from './client';

// ---------- Auth ----------
export const authApi = {
  register: (payload) => client.post('/auth/register', payload).then((r) => r.data.data),
  login: (payload) => client.post('/auth/login', payload).then((r) => r.data.data),
  me: () => client.get('/auth/me').then((r) => r.data.data.user),
  forgotPassword: (email) => client.post('/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (token, newPassword) =>
    client.post('/auth/reset-password', { token, newPassword }).then((r) => r.data.data),
};

// ---------- Exchange rates ----------
export const rateApi = {
  get: (base) => client.get('/rates', { params: base ? { base } : {} }).then((r) => r.data.data),
};

// ---------- Income ----------
export const incomeApi = {
  meta: () => client.get('/incomes/meta').then((r) => r.data.data),
  overview: () => client.get('/incomes/overview').then((r) => r.data.data),
  position: () => client.get('/incomes/position').then((r) => r.data.data.position),
  list: (params) => client.get('/incomes', { params }).then((r) => r.data),
  get: (id) => client.get(`/incomes/${id}`).then((r) => r.data.data.income),
  create: (payload) => client.post('/incomes', payload).then((r) => r.data.data.income),
  update: (id, payload) => client.put(`/incomes/${id}`, payload).then((r) => r.data.data.income),
  remove: (id) => client.delete(`/incomes/${id}`).then((r) => r.data),
};

// ---------- Autopay (scheduled transactions) ----------
export const autopayApi = {
  meta: () => client.get('/autopays/meta').then((r) => r.data.data),
  list: () => client.get('/autopays').then((r) => r.data.data),
  create: (payload) => client.post('/autopays', payload).then((r) => r.data.data.autopay),
  update: (id, payload) => client.put(`/autopays/${id}`, payload).then((r) => r.data.data.autopay),
  remove: (id) => client.delete(`/autopays/${id}`).then((r) => r.data),
  confirm: (id, pendingId, amount) =>
    client.post(`/autopays/${id}/pending/${pendingId}/confirm`, amount ? { amount } : {}).then((r) => r.data.data),
  skip: (id, pendingId) =>
    client.post(`/autopays/${id}/pending/${pendingId}/skip`).then((r) => r.data.data),
};

// ---------- Expenses ----------
export const expenseApi = {
  meta: () => client.get('/expenses/meta').then((r) => r.data.data),
  dashboard: () => client.get('/expenses/dashboard').then((r) => r.data.data),

  list: (params) => client.get('/expenses', { params }).then((r) => r.data),

  get: (id) => client.get(`/expenses/${id}`).then((r) => r.data.data.expense),

  /**
   * Create with optional receipt. Uses multipart/form-data when a file is
   * present; onUploadProgress powers the progress bar.
   */
  create: (payload, file, onUploadProgress) => {
    const form = new FormData();
    Object.entries(payload).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return;
      form.append(key, key === 'tags' ? JSON.stringify(value) : value);
    });
    if (file) form.append('receipt', file);
    return client
      .post('/expenses', form, { onUploadProgress })
      .then((r) => r.data.data.expense);
  },

  update: (id, payload) => client.put(`/expenses/${id}`, payload).then((r) => r.data.data.expense),
  remove: (id) => client.delete(`/expenses/${id}`).then((r) => r.data),

  /** Deletes a multi-selection in one request. */
  bulkDelete: (ids) => client.post('/expenses/bulk-delete', { ids }).then((r) => r.data.data),

  /** OCRs a bill photo/PDF and returns suggested expense fields (no DB write). */
  scanReceipt: (file, onUploadProgress) => {
    const form = new FormData();
    form.append('receipt', file);
    return client
      .post('/expenses/scan', form, { onUploadProgress, timeout: 90000 })
      .then((r) => r.data.data.suggestion);
  },

  /** Uploads a CSV bank statement; returns parsed transactions (no DB write). */
  importPreview: (file, onUploadProgress) => {
    const form = new FormData();
    form.append('statement', file);
    return client
      .post('/expenses/import/preview', form, { onUploadProgress })
      .then((r) => r.data.data);
  },

  /** Bulk-creates the reviewed rows. */
  importCommit: (expenses) =>
    client.post('/expenses/import', { expenses }).then((r) => r.data.data),

  uploadReceipt: (id, file, onUploadProgress) => {
    const form = new FormData();
    form.append('receipt', file);
    return client
      .post(`/expenses/${id}/receipt`, form, { onUploadProgress })
      .then((r) => r.data.data.expense);
  },
  removeReceipt: (id) => client.delete(`/expenses/${id}/receipt`).then((r) => r.data.data.expense),
};

// ---------- Reports ----------
export const reportApi = {
  get: (params) => client.get('/reports', { params }).then((r) => r.data.data.report),

  /** Downloads a CSV/PDF blob and triggers a browser save. */
  download: async (params) => {
    const response = await client.get('/reports/export', { params, responseType: 'blob' });
    const disposition = response.headers['content-disposition'] || '';
    const match = disposition.match(/filename="(.+)"/);
    const filename = match ? match[1] : `cloudledger-report.${params.format}`;

    const url = URL.createObjectURL(response.data);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};

// ---------- Users ----------
export const userApi = {
  updateProfile: (payload) => client.put('/users/profile', payload).then((r) => r.data.data.user),
  changePassword: (payload) => client.put('/users/password', payload).then((r) => r.data),
  activity: (limit = 10) =>
    client.get('/users/activity', { params: { limit } }).then((r) => r.data.data.activity),
};
