import React, { useState, useEffect } from "react";
import { Link, useSearchParams, useNavigate } from "react-router-dom";
import axios from "axios";
import SiteNav from "./SiteNav.jsx";
import SiteFooter from "./SiteFooter.jsx";
import { showToast } from "./Toast.jsx";

const API_BASE = (import.meta.env.VITE_API_URL || "http://localhost:3001").replace(/\/+$/, "");

const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [tokenFromUrl, setTokenFromUrl] = useState("");

  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const t = searchParams.get("token");
    setTokenFromUrl(t ? t.trim() : "");
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    const payload = tokenFromUrl
      ? { token: tokenFromUrl, password, confirmPassword }
      : {
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          password,
          confirmPassword
        };

    if (!tokenFromUrl) {
      if (!payload.email) {
        setError("Enter your email.");
        return;
      }
      if (!payload.otp || payload.otp.length < 6) {
        setError("Enter the 6-digit code from your email.");
        return;
      }
    }

    setLoading(true);
    try {
      const res = await axios.post(`${API_BASE}/api/auth/reset-password`, payload, {
        headers: { "Content-Type": "application/json" }
      });
      if (res.data.success) {
        showToast(res.data.message || "Password updated.", "success");
        navigate("/login", { replace: true });
      }
    } catch (err) {
      setError(err.response?.data?.message || "Could not reset password. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const usingLink = Boolean(tokenFromUrl);

  return (
    <div className="login-page">
      <SiteNav isGuest={true} />
      <section className="login-hero">
        <div className="login-overlay">
          <div className="login-content login-content--wide">
            <h1>Reset password</h1>
            <p>
              {usingLink
                ? "Choose a new password for your BookNest account."
                : "Enter your email, the 6-digit OTP from your BookNest email, and your new password."}
            </p>

            <form onSubmit={handleSubmit} className="login-form">
              {error && <p className="error-message">{error}</p>}

              {!usingLink && (
                <>
                  <div className="form-group">
                    <label htmlFor="reset-email">Email</label>
                    <input
                      id="reset-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required={!usingLink}
                      autoComplete="email"
                      placeholder="you@example.com"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="reset-otp">OTP (6 digits)</label>
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      autoComplete="one-time-code"
                      placeholder="e.g. 123456"
                    />
                    <span className="form-hint-inline">From the BookNest &quot;Reset your password&quot; email</span>
                  </div>
                </>
              )}

              <div className="form-group">
                <label htmlFor="reset-password">New password</label>
                <input
                  id="reset-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="At least 6 characters"
                />
              </div>
              <div className="form-group">
                <label htmlFor="reset-confirm">Confirm password</label>
                <input
                  id="reset-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength={6}
                  autoComplete="new-password"
                  placeholder="Repeat new password"
                />
              </div>

              <button type="submit" className="btn-primary full-width" disabled={loading}>
                {loading ? "Updating…" : "Update password"}
              </button>
            </form>

            {!usingLink && (
              <p className="login-footer login-footer--muted">
                Open the reset link from your email on this device to skip entering the code.
              </p>
            )}
            <p className="login-footer">
              <Link to="/forgot-password">Request a new reset email</Link>
              {" · "}
              <Link to="/login">Sign in</Link>
            </p>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
};

export default ResetPasswordPage;
