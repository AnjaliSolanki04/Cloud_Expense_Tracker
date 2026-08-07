/**
 * Central Axios instance.
 *
 * - Base URL comes from VITE_API_URL (empty in dev -> Vite proxy).
 * - Request interceptor attaches the JWT from localStorage.
 * - Response interceptor normalises errors into a single { message,
 *   errors, status } shape and broadcasts a global "auth:logout" event on
 *   401 so the AuthContext can clear the session from one place.
 */
import axios from 'axios';

const client = axios.create({
  baseURL: `${import.meta.env.VITE_API_URL || ''}/api/v1`,
  timeout: 30000,
});

export const TOKEN_KEY = 'cloudledger_token';

client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;

    // Expired/invalid session: notify the app once, globally.
    if (status === 401 && !error.config?.url?.includes('/auth/')) {
      window.dispatchEvent(new CustomEvent('auth:logout'));
    }

    const normalised = {
      status,
      message:
        error.response?.data?.message ||
        (error.code === 'ECONNABORTED'
          ? 'Request timed out. Please check your connection.'
          : 'Network error. Is the server reachable?'),
      errors: error.response?.data?.errors || [],
    };
    return Promise.reject(normalised);
  }
);

export default client;
