/**
 * Settings: theme preference + change password.
 */
import { useState } from 'react';
import { userApi } from '../api/endpoints';
import { useTheme } from '../context/ThemeContext';
import { useAccent } from '../context/AccentContext';
import { useToast } from '../context/ToastContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Icon from '../components/ui/Icon';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function Settings() {
  useDocumentTitle('Settings');
  const { theme, toggleTheme } = useTheme();
  const { accent, setAccent, accents } = useAccent();
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [saving, setSaving] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving(true);
    try {
      await userApi.changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.success('Password changed');
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold">Settings</h1>

      {/* Appearance */}
      <div className="card space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-semibold">Appearance</h2>
            <p className="mt-0.5 text-sm muted">Currently using {theme} mode.</p>
          </div>
          <Button variant="secondary" icon={theme === 'dark' ? 'sun' : 'moon'} onClick={toggleTheme}>
            {theme === 'dark' ? 'Light' : 'Dark'}
          </Button>
        </div>

        {/* Accent colour */}
        <div className="border-t border-ink-200 pt-5 dark:border-white/[0.07]">
          <p className="text-sm font-medium">Accent colour</p>
          <p className="mt-0.5 text-sm muted">
            Changes buttons, charts, highlights, and the background glow across the whole app.
          </p>

          <div className="mt-4 flex flex-wrap gap-2.5">
            {Object.entries(accents).map(([key, value]) => {
              const active = accent === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setAccent(key)}
                  aria-pressed={active}
                  aria-label={`Use ${value.label} accent`}
                  title={value.label}
                  className={`group relative grid h-10 w-10 place-items-center rounded-full transition ${
                    active
                      ? 'ring-2 ring-offset-2 ring-ink-900 ring-offset-white dark:ring-white dark:ring-offset-[#0a0a0c]'
                      : 'ring-1 ring-inset ring-black/10 hover:scale-110 dark:ring-white/15'
                  }`}
                  style={{ backgroundColor: value.preview }}
                >
                  {active && <Icon name="check" size="sm" className="text-white" strokeWidth={3} />}
                </button>
              );
            })}
          </div>

          <p className="mt-3 text-xs muted">
            Selected: <span className="font-medium text-ink-700 dark:text-ink-200">{accents[accent].label}</span>
          </p>
        </div>
      </div>

      {/* Change password */}
      <form onSubmit={handlePasswordChange} className="card space-y-4">
        <div>
          <h2 className="font-semibold">Change password</h2>
          <p className="text-sm text-ink-500">
            Minimum 8 characters with an uppercase letter, lowercase letter, and a number.
          </p>
        </div>
        <Input id="current" label="Current password" type="password" autoComplete="current-password" required value={form.currentPassword} onChange={set('currentPassword')} />
        <Input id="new" label="New password" type="password" autoComplete="new-password" required value={form.newPassword} onChange={set('newPassword')} />
        <Input
          id="confirm-new"
          label="Confirm new password"
          type="password"
          autoComplete="new-password"
          required
          value={form.confirm}
          onChange={set('confirm')}
          error={form.confirm && form.confirm !== form.newPassword ? 'Passwords do not match' : undefined}
        />
        <div className="flex justify-end">
          <Button type="submit" loading={saving}>Update password</Button>
        </div>
      </form>

      {/* About */}
      <div className="card text-sm text-ink-500 dark:text-ink-400">
        <h2 className="mb-1 font-semibold text-ink-900 dark:text-white">About CloudLedger</h2>
        <p>
          Version 1.0.0 · React + Express + MongoDB Atlas + AWS S3. Receipts are stored encrypted in a
          private S3 bucket and served via time-limited links.
        </p>
      </div>
    </div>
  );
}
