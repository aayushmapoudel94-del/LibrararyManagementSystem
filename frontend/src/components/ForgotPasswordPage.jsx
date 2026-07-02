import React, { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import SiteNav from "./SiteNav.jsx";
import SiteFooter from "./SiteFooter.jsx";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [debugInfo, setDebugInfo] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!email.trim()) {
      setError("Please enter your email.");
      return;
    }
    setLoading(true);
    try {
      const res = await axios.post(
        `${API_BASE}/api/auth/forgot-password`,
        { email: email.trim() },
        { headers: { "Content-Type": "application/json" } }
      );
      if (res.data.success) {
        setSent(true);
        setDebugInfo(res.data.debug || null);
      }
    } catch (err) {
      const data = err.response?.data;
      const msg = data?.message;
      const detail = data?.detail;
      if (msg) {
        setError(detail ? `${msg} (${detail})` : msg);
      } else if (err.code === "ERR_NETWORK" || err.message === "Network Error") {
        setError(
          "Cannot reach the API. Start the backend (default port 3001) and set VITE_API_URL in .env if it is not http://localhost:3001."
        );
      } else {
        setError("Something went wrong. Try again.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="forgot-pw-page">
      <SiteNav isGuest={true} />

      <section className="forgot-pw-section">
        <div className="forgot-pw-card">
          <div className="forgot-pw-icon"></div>
          <h1>Forgot password</h1>
          <p className="forgot-pw-subtitle">
            {sent
              ? "If an account exists for that email, you should receive a message with a reset link (1 hour) and a 6-digit code (15 minutes)."
              : "Enter the email you use for BookNest. We will email you a reset link and a 6-digit OTP from BookNest Library."}
          </p>

          {sent ? (
            <div className="forgot-pw-success">
              <p className="forgot-pw-hint">
                ✉️ Check your spam folder if you do not see it within a few minutes.
              </p>
              {debugInfo && (
                <div className="forgot-pw-debug">
                  <p><strong>Local reset info:</strong></p>
                  {debugInfo.resetUrl && (
                    <p>
                      Reset link: <a href={debugInfo.resetUrl} target="_blank" rel="noreferrer">Open reset page</a>
                    </p>
                  )}
                  {debugInfo.otp && (
                    <p>OTP: <code>{debugInfo.otp}</code></p>
                  )}
                  <p style={{ fontSize: '0.85rem', color: '#555' }}>
                    This debug info is only shown in development when email sending is not configured.
                  </p>
                </div>
              )}
              <Link to="/login" className="forgot-pw-btn">
                Back to sign in
              </Link>
              <p className="forgot-pw-footer" style={{ marginTop: "1rem" }}>
                Wrong email?{" "}
                <button
                  type="button"
                  className="forgot-pw-link-btn"
                  onClick={() => {
                    setSent(false);
                    setEmail("");
                    setDebugInfo(null);
                  }}
                >
                  Try again
                </button>
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="forgot-pw-form">
              {error && <p className="forgot-pw-error">{error}</p>}
              <div className="forgot-pw-field">
                <label htmlFor="forgot-email">Email address</label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError("");
                  }}
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                />
              </div>
              <button type="submit" className="forgot-pw-btn" disabled={loading}>
                {loading ? "Sending…" : "Send reset link & OTP"}
              </button>
            </form>
          )}

          <p className="forgot-pw-footer">
            Remember your password? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
};

export default ForgotPasswordPage;
