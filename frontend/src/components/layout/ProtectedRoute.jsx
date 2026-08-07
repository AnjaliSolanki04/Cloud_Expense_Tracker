/**
 * Route guard: unauthenticated users are redirected to /login, keeping
 * the page they wanted in router state so login can bounce them back.
 */
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../ui/Spinner';

export default function ProtectedRoute({ children }) {
  const { user, initialising } = useAuth();
  const location = useLocation();

  // While the stored token is being validated, show a full-page loader
  // instead of flashing the login page.
  if (initialising) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner size="lg" className="text-accent-600" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return children;
}
