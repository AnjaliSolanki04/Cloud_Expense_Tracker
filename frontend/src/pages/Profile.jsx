/**
 * Profile: edit display name, currency, monthly budget, avatar colour,
 * and view recent account activity.
 */
import { useEffect, useState } from 'react';
import { userApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useCurrency } from '../context/CurrencyContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import useDocumentTitle from '../hooks/useDocumentTitle';
import { formatDateTime, ACTIVITY_LABELS } from '../utils/format';

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#14b8a6'];

export default function Profile() {
  useDocumentTitle('Profile');
  const { user, setUser } = useAuth();
  const toast = useToast();
  const { currencies, base, rate, stale, fmt } = useCurrency();
  const [form, setForm] = useState({ name: '', currency: 'INR', monthlyBudget: '', budgetMode: 'income', avatarColor: '#4f46e5' });
  const [saving, setSaving] = useState(false);
  const [activity, setActivity] = useState([]);

  useEffect(() => {
    if (user) {
      setForm({
        name: user.name || '',
        currency: user.currency || 'INR',
        monthlyBudget: user.monthlyBudget ?? '',
        budgetMode: user.budgetMode || 'income',
        avatarColor: user.avatarColor || '#4f46e5',
      });
    }
  }, [user]);

  useEffect(() => {
    userApi.activity(15).then(setActivity).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await userApi.updateProfile({
        name: form.name.trim(),
        currency: form.currency.toUpperCase(),
        monthlyBudget: Number(form.monthlyBudget) || 0,
        budgetMode: form.budgetMode,
        avatarColor: form.avatarColor,
      });
      setUser(updated);
      toast.success('Profile updated');
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <h1 className="text-2xl font-bold">Profile</h1>

        <form onSubmit={handleSubmit} className="card space-y-4">
          <div className="flex items-center gap-4">
            <span
              className="flex h-16 w-16 items-center justify-center rounded-full text-2xl font-bold text-white"
              style={{ backgroundColor: form.avatarColor }}
            >
              {form.name?.charAt(0)?.toUpperCase() || '?'}
            </span>
            <div>
              <p className="font-semibold">{user?.name}</p>
              <p className="text-sm text-ink-500">{user?.email}</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input id="name" label="Display name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} minLength={2} maxLength={60} required />
            <div>
              <label htmlFor="currency" className="label">Display currency</label>
              <select
                id="currency"
                className="input"
                value={form.currency}
                onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
              >
                {(currencies.length ? currencies : [{ code: base, name: base, symbol: '' }]).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <Input id="budget" label={`Monthly budget (in ${base})`} type="number" min="0" value={form.monthlyBudget} onChange={(e) => setForm((f) => ({ ...f, monthlyBudget: e.target.value }))} placeholder="40000" />
          </div>

          {/* Live conversion notice */}
          {form.currency !== base && (
            <div className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-sm dark:border-sky-800 dark:bg-sky-950/40">
              <p className="font-medium text-sky-900 dark:text-sky-200">
                Amounts are converted at the live rate
              </p>
              <p className="mt-1 text-sky-800 dark:text-sky-300">
                Your data is stored in <strong>{base}</strong> and shown in{' '}
                <strong>{form.currency}</strong>
                {rate ? ` — 1 ${base} = ${rate.toFixed(4)} ${form.currency}` : ''}. Example: 1,000 {base} ={' '}
                {fmt(1000)}.
              </p>
              {stale && (
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                  Live rates couldn't be refreshed just now — showing the last known rate.
                </p>
              )}
            </div>
          )}

          {/* Budget mode */}
          <div>
            <p className="label">How should your monthly budget be set?</p>
            <div className="space-y-2">
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
                <input
                  type="radio"
                  name="budgetMode"
                  className="mt-1"
                  checked={form.budgetMode === 'income'}
                  onChange={() => setForm((f) => ({ ...f, budgetMode: 'income' }))}
                />
                <span className="text-sm">
                  <span className="font-medium">From my income (recommended)</span>
                  <span className="block text-ink-500 dark:text-ink-400">
                    Your budget each month equals what you actually earned that month. Falls back to
                    the fixed amount below until income is recorded.
                  </span>
                </span>
              </label>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-ink-200 p-3 dark:border-ink-700">
                <input
                  type="radio"
                  name="budgetMode"
                  className="mt-1"
                  checked={form.budgetMode === 'fixed'}
                  onChange={() => setForm((f) => ({ ...f, budgetMode: 'fixed' }))}
                />
                <span className="text-sm">
                  <span className="font-medium">Always use the fixed amount</span>
                  <span className="block text-ink-500 dark:text-ink-400">
                    Keeps the same spending limit every month regardless of income.
                  </span>
                </span>
              </label>
            </div>
          </div>

          <div>
            <p className="label">Avatar colour</p>
            <div className="flex gap-2">
              {AVATAR_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={`Choose colour ${color}`}
                  onClick={() => setForm((f) => ({ ...f, avatarColor: color }))}
                  className={`h-8 w-8 rounded-full transition ${form.avatarColor === color ? 'ring-2 ring-offset-2 ring-ink-500 dark:ring-offset-ink-900' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={saving}>Save profile</Button>
          </div>
        </form>
      </div>

      <div className="space-y-4">
        <h2 className="text-2xl font-bold opacity-0 hidden lg:block" aria-hidden>·</h2>
        <div className="card">
          <h2 className="mb-3 font-semibold">Account activity</h2>
          {activity.length === 0 ? (
            <p className="text-sm text-ink-400">No activity yet.</p>
          ) : (
            <ul className="space-y-3">
              {activity.map((item) => (
                <li key={item._id} className="text-sm">
                  <p className="font-medium">{ACTIVITY_LABELS[item.action] || item.action}</p>
                  <p className="text-xs text-ink-400">{formatDateTime(item.createdAt)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
