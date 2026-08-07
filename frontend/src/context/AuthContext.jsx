/**
 * Session state for the whole app.
 *
 * On mount: if a token exists in localStorage, call /auth/me to restore
 * the session (an invalid token clears itself). The axios interceptor
 * dispatches "auth:logout" on any 401, which funnels every expiry path
 * through the same logout handler.
 */
import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { authApi } from '../api/endpoints';
import { TOKEN_KEY } from '../api/client';
import { useToast } from './ToastContext';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initialising, setInitialising] = useState(true);
  const navigate = useNavigate();
  const toast = useToast();

  // Restore session from a stored token on first load.
  useEffect(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setInitialising(false);
      return;
    }
    authApi
      .me()
      .then(setUser)
      .catch(() => localStorage.removeItem(TOKEN_KEY))
      .finally(() => setInitialising(false));
  }, []);

  const applySession = useCallback(({ token, user: profile }) => {
    localStorage.setItem(TOKEN_KEY, token);
    setUser(profile);
  }, []);

  const login = useCallback(
    async (credentials) => {
      const session = await authApi.login(credentials);
      applySession(session);
    },
    [applySession]
  );

  const register = useCallback(
    async (payload) => {
      const session = await authApi.register(payload);
      applySession(session);
    },
    [applySession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
    navigate('/login');
  }, [navigate]);

  // Global 401 handler (token expired mid-session).
  useEffect(() => {
    const onForcedLogout = () => {
      if (localStorage.getItem(TOKEN_KEY)) {
        toast.info('Your session expired. Please log in again.');
      }
      logout();
    };
    window.addEventListener('auth:logout', onForcedLogout);
    return () => window.removeEventListener('auth:logout', onForcedLogout);
  }, [logout, toast]);

  return (
    <AuthContext.Provider value={{ user, setUser, initialising, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
