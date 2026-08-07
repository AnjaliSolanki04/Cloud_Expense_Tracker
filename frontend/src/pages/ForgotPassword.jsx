/**
 * Forgot password - step 1: request a reset link by email.
 *
 * The success screen is shown regardless of whether the email exists,
 * mirroring the API's anti-enumeration behaviour.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../api/endpoints';
import { useToast } from '../context/ToastContext';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import Logo from '../components/ui/Logo';
import useDocumentTitle from '../hooks/useDocumentTitle';
import Icon from '../components/ui/Icon';

export default function ForgotPassword() {
  useDocumentTitle('Forgot password');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  // Dev convenience: when SMTP isn't configured the API returns the link.
  const [devUrl, setDevUrl] = useState(null);
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await authApi.forgotPassword(email);
      setDevUrl(res.data?.devResetUrl || null);
      setSent(true);
    } catch (err) {
      toast.error(err.message);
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

        {sent ? (
          <div className="card space-y-4 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-accent-500/10 text-accent-600 dark:text-accent-400"><Icon name="mail" size="lg" /></span>
            <h1 className="text-xl font-bold">Check your inbox</h1>
            <p className="text-sm text-ink-500 dark:text-ink-400">
              If an account exists for <strong>{email}</strong>, we've sent a link to reset your
              password. It expires in 60 minutes.
            </p>

            {devUrl && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-left text-xs dark:border-amber-700 dark:bg-amber-950/40">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Development mode — email sending isn't configured.
                </p>
                <p className="mt-1 text-amber-800 dark:text-amber-300">Use this link to continue:</p>
                <a href={devUrl} className="mt-1 block break-all font-medium text-accent-600 underline dark:text-accent-400">
                  {devUrl}
                </a>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button variant="secondary" onClick={() => { setSent(false); setDevUrl(null); }}>
                Use a different email
              </Button>
              <Link to="/login" className="text-sm font-semibold text-accent-600 hover:underline dark:text-accent-400">
                Back to log in
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="card space-y-4">
            <div>
              <h1 className="text-xl font-bold">Forgot your password?</h1>
              <p className="mt-1 text-sm text-ink-500 dark:text-ink-400">
                Enter your email and we'll send you a link to set a new one.
              </p>
            </div>
            <Input
              id="email"
              label="Email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
            <Button type="submit" loading={loading} className="w-full">
              Send reset link
            </Button>
            <p className="text-center text-sm text-ink-500 dark:text-ink-400">
              Remembered it?{' '}
              <Link to="/login" className="font-semibold text-accent-600 hover:underline dark:text-accent-400">
                Log in
              </Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
