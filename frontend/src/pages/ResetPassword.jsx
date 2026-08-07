/**
 * Forgot password - step 2: set a new password using the emailed token.
 * The token arrives as ?token=... in the URL.
 */
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { TOKEN_KEY } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';
import Icon from '../components/ui/Icon';

const RULES = [
  { id: 'len', label: 'At least 8 characters', test: (p) => p.length >= 8 },
  { id: 'upper', label: 'One uppercase letter', test: (p) => /[A-Z]/.test(p) },
  { id: 'lower', label: 'One lowercase letter', test: (p) => /[a-z]/.test(p) },
  { id: 'digit', label: 'One number', test: (p) => /\d/.test(p) },
];

export default function ResetPassword() {
  useDocumentTitle('Reset password');
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [form, setForm] = useState({ password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const { setUser } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const passwordOk = RULES.every((r) => r.test(form.password));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passwordOk) return toast.error('Password does not meet the requirements');
    if (form.password !== form.confirm) return toast.error('Passwords do not match');

    setLoading(true);
    try {
      // The API signs the user in on success - store the token and go.
      const session = await authApi.resetPassword(token, form.password);
      localStorage.setItem(TOKEN_KEY, session.token);
      setUser(session.user);
      toast.success('Password updated — you are logged in');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="card max-w-md text-center">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Icon name="alert" size="lg" />
          </span>
          <h1 className="mt-4 text-xl font-semibold">This link is incomplete</h1>
          <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
            Open the reset link directly from your email, or request a new one.
          </p>
          <Link to="/forgot-password" className="mt-4 inline-block rounded-lg bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-accent-50 via-white to-ink-100 px-4 dark:from-ink-950 dark:via-ink-950 dark:to-ink-900">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-7 flex justify-center">
          <Logo size="lg" />
        </div>
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <h1 className="text-xl font-bold">Choose a new password</h1>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
              Pick something you haven't used before.
            </p>
          </div>

          <Input id="password" label="New password" type="password" required autoComplete="new-password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} placeholder="••••••••" />

          {form.password && (
            <ul className="grid grid-cols-2 gap-1 text-xs">
              {RULES.map((rule) => {
                const ok = rule.test(form.password);
                return (
                  <li
                    key={rule.id}
                    className={`flex items-center gap-1.5 ${ok ? 'text-positive-600 dark:text-positive-400' : 'text-ink-400'}`}
                  >
                    <Icon name={ok ? 'check' : 'close'} size="xs" strokeWidth={2.5} />
                    {rule.label}
                  </li>
                );
              })}
            </ul>
          )}

          <Input
            id="confirm"
            label="Confirm new password"
            type="password"
            required
            autoComplete="new-password"
            value={form.confirm}
            onChange={(e) => setForm((f) => ({ ...f, confirm: e.target.value }))}
            placeholder="••••••••"
            error={form.confirm && form.confirm !== form.password ? 'Passwords do not match' : undefined}
          />

          <Button type="submit" loading={loading} className="w-full">
            Set new password
          </Button>
        </form>
      </div>
    </div>
  );
}
