import React, { useState, useEffect } from 'react';
import './Toast.css';

const TOAST_DURATION = 4000;
const DUPLICATE_GUARD_MS = 1200;

export const showToast = (message, type = 'success') => {
  if (!message) return;
  const normalizedType = type || 'success';
  const sig = `${normalizedType}::${message}`;
  const now = Date.now();
  const lastSig = window.__booknestLastToastSig || '';
  const lastAt = window.__booknestLastToastAt || 0;

  // Global dedupe: prevents duplicate dispatches from multiple callers.
  if (sig === lastSig && now - lastAt < DUPLICATE_GUARD_MS) {
    return;
  }

  window.__booknestLastToastSig = sig;
  window.__booknestLastToastAt = now;
  window.dispatchEvent(new CustomEvent('show-toast', { detail: { message, type } }));
};

const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    let lastToastSig = '';
    let lastToastAt = 0;

    const handleShow = (e) => {
      const { message, type } = e.detail || {};
      if (!message) return;

      const normalizedType = type || 'success';
      const sig = `${normalizedType}::${message}`;
      const now = Date.now();

      // Prevent duplicate toasts fired back-to-back with same content.
      if (sig === lastToastSig && now - lastToastAt < DUPLICATE_GUARD_MS) {
        return;
      }

      lastToastSig = sig;
      lastToastAt = now;

      const id = `${now}-${Math.random().toString(36).slice(2, 8)}`;
      setToasts((prev) => [...prev, { id, message, type: normalizedType }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, TOAST_DURATION);
    };
    window.addEventListener('show-toast', handleShow);
    return () => window.removeEventListener('show-toast', handleShow);
  }, []);

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.type}`}>
          <span className="toast-icon">
            {t.type === 'success' && '✓'}
            {t.type === 'info' && 'ℹ'}
            {t.type === 'warning' && '⚠'}
            {t.type === 'error' && '!'}
          </span>
          <span className="toast-message">{t.message}</span>
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
