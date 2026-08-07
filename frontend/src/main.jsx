import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';

import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { AccentProvider } from './context/AccentContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { CurrencyProvider } from './context/CurrencyContext';
import './index.css';

// Provider order: Theme (no deps) -> Toast (used by Auth for error toasts)
// -> Auth (needs Toast) -> Router-driven App.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ThemeProvider>
        <AccentProvider>
        <ToastProvider>
          <AuthProvider>
            {/* Needs the user's base/display currency, so it sits inside Auth. */}
            <CurrencyProvider>
              <App />
            </CurrencyProvider>
          </AuthProvider>
        </ToastProvider>
        </AccentProvider>
      </ThemeProvider>
    </BrowserRouter>
  </React.StrictMode>
);
