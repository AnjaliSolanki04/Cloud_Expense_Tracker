/**
 * Registration page with live password-strength hinting that mirrors the
 * backend password policy (8+ chars, upper, lower, digit).
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

export default function Register() {
  useDocumentTitle('Create account');
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [loading, setLoading] = useState(false);
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const passwordOk = RULES.every((r) => r.test(form.password));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!passwordOk) {
      toast.error('Password does not meet the requirements');
      return;
    }
    if (form.password !== form.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await register({ name: form.name.trim(), email: form.email, password: form.password });
      toast.success('Account created — welcome aboard!');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.errors?.[0]?.message || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-accent-50 via-white to-ink-100 px-4 py-8 dark:from-ink-950 dark:via-ink-950 dark:to-ink-900">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-7 flex justify-center">
          <Logo size="lg" />
        </div>
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <h1 className="text-xl font-bold">Create your free account</h1>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
              No credit card required. Your data stays yours.
            </p>
          </div>
          <Input id="name" label="Full name" required minLength={2} maxLength={60} value={form.name} onChange={set('name')} placeholder="Anjali Solanki" autoComplete="name" />
          <Input id="email" label="Email" type="email" required value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
          <Input id="password" label="Password" type="password" required value={form.password} onChange={set('password')} placeholder="••••••••" autoComplete="new-password" />

          {/* Live password checklist */}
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

          <Input id="confirm" label="Confirm password" type="password" required value={form.confirm} onChange={set('confirm')} placeholder="••••••••" autoComplete="new-password" error={form.confirm && form.confirm !== form.password ? 'Passwords do not match' : undefined} />

          <Button type="submit" loading={loading} className="w-full">
            Create account
          </Button>
          <p className="text-center text-sm text-ink-500 dark:text-ink-400">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-accent-600 hover:underline dark:text-accent-400">
              Log in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
