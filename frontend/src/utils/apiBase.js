/**
 * Backend origin (scheme + host + port), no trailing slash, no /api suffix.
 * Set VITE_API_URL in frontend .env (e.g. http://localhost:3001 or https://your-api.onrender.com).
 */
export function getApiOrigin() {
  const raw = import.meta.env.VITE_API_URL || 'http://localhost:3001';
  return String(raw)
    .trim()
    .replace(/\/+$/, '')
    .replace(/\/api\/?$/i, '');
}

/** Full API base including /api — use for fetch(`${getApiBaseUrl()}/books/...`). */
export function getApiBaseUrl() {
  return `${getApiOrigin()}/api`;
}

/** User-facing message for failed axios login/signup requests (defense-friendly). */
export function getAuthApiErrorMessage(err, fallback = "Invalid credentials. Try again.") {
  const msg = err?.response?.data?.message;
  if (msg) return msg;
  if (err?.code === "ERR_NETWORK" || err?.message === "Network Error") {
    return (
      "Cannot reach the API server. Start the backend (e.g. port 3001), ensure MongoDB is running, " +
      "and set VITE_API_URL in frontend/.env to your API base URL (no /api at the end)."
    );
  }
  if (err?.response?.status === 503) {
    return err.response?.data?.message || "Service temporarily unavailable. Check backend logs.";
  }
  return fallback;
}
