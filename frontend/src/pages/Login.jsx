/**
 * Login page. On success, redirects to the page the user originally
 * requested (stored by ProtectedRoute) or the dashboard.
 */
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';

export default function Login() {
  useDocumentTitle('Log in');
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(form);
      toast.success('Welcome back!');
      navigate(location.state?.from || '/dashboard', { replace: true });
    } catch (err) {
      toast.error(err.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-accent-50 via-white to-ink-100 px-4 dark:from-ink-950 dark:via-ink-950 dark:to-ink-900">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-7 flex justify-center">
          <Logo size="lg" />
        </div>
        <form onSubmit={handleSubmit} className="card space-y-4">
          <div>
            <h1 className="text-xl font-bold">Log in to your account</h1>
            <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
              Track expenses, receipts, and reports in one place.
            </p>
          </div>
          <Input
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            placeholder="you@example.com"
          />
          <Input
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            placeholder="••••••••"
          />
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-medium text-accent-600 hover:underline dark:text-accent-400">
              Forgot password?
            </Link>
          </div>
          <Button type="submit" loading={loading} className="w-full">
            Log in
          </Button>
          <p className="text-center text-sm text-ink-500 dark:text-ink-400">
            New to CloudLedger?{' '}
            <Link to="/register" className="font-semibold text-accent-600 hover:underline dark:text-accent-400">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
