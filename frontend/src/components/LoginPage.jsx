import React, { useState, useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import SiteNav from "./SiteNav.jsx";
import SiteFooter from "./SiteFooter.jsx";
import { showToast } from "./Toast.jsx";
import { getApiOrigin, getAuthApiErrorMessage } from "../utils/apiBase.js";

const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpExpiry, setOtpExpiry] = useState(null);
  const navigate = useNavigate();

  // Countdown timer for OTP expiry
  useEffect(() => {
    if (!otpExpiry) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, otpExpiry - now);

      if (remaining === 0) {
        clearInterval(interval);
        setOtpStep(false);
        setOtp("");
        setOtpExpiry(null);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [otpExpiry]);

  // If already logged in, redirect to appropriate dashboard
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userJson = localStorage.getItem('user');
    if (token && userJson) {
      try {
        const u = JSON.parse(userJson);
        const role = (u.role || '').toLowerCase();
        if (role === 'author') navigate('/homepage', { replace: true });
        else if (role === 'admin') navigate('/admin/dashboard', { replace: true });
        else navigate('/homepage', { replace: true });
        return;
      } catch (_) {}
    }
  }, [navigate]);

  useEffect(() => {
    const err = searchParams.get('error');
    if (err === 'google_auth_failed') setError('Google sign-in failed. Please try again or use email/password.');
    if (err === 'google_not_configured') setError('Google login is not set up yet. Use email/password to sign in.');
    if (err === 'no_token') setError('Invalid login. Please try again.');
  }, [searchParams]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
  };

  const handleOtpChange = (e) => {
    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
    setError("");
  };

  // Step 1: Submit credentials to get OTP
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!formData.email || !formData.password) {
      setError("Please fill in all fields");
      setLoading(false);
      return;
    }

    if (formData.password.length < 6) {
      setError("Password must be at least 6 characters.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${getApiOrigin()}/api/auth/login`, formData, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.data.otpRequired) {
        // Regular user flow — proceed to OTP step
        setOtpStep(true);
        setOtpExpiry(Date.now() + 5 * 60 * 1000); // 5 minutes
        showToast("Verification code sent to your email. Please check your inbox.", 'info');
      } else if (response.data.success && response.data.data) {
        // Immediate login (like for Admin Bypass)
        const userData = response.data.data;
        const role = (userData.role || '').toLowerCase();
        
        localStorage.setItem("token", userData.token);
        localStorage.setItem("user", JSON.stringify(userData));
        
        showToast(`Welcome back, ${userData.name}! Logged in successfully.`, 'success');
        
        if (role === 'admin') {
          navigate("/admin/dashboard");
        } else {
          navigate("/homepage");
        }
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(getAuthApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and complete login
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    if (!otp || otp.length !== 6) {
      setError("Please enter a valid 6-digit code");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${getApiOrigin()}/api/auth/verify-login-otp`, 
        { email: formData.email, otp },
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (response.data.success) {
        const userData = response.data.data;
        const role = (userData.role || '').toLowerCase();
        localStorage.setItem("token", userData.token);
        localStorage.setItem("user", JSON.stringify({ ...userData, role: userData.role || role }));

        if (role === 'author') {
          showToast(`Welcome back, ${userData.name}! Logged in successfully.`, 'success');
          navigate("/homepage");
        } else if (role === 'admin') {
          showToast(`Welcome back, ${userData.name}! Logged in to Admin Dashboard.`, 'success');
          navigate("/admin/dashboard");
        } else {
          showToast(`Welcome back, ${userData.name}! Logged in to User Dashboard.`, 'success');
          navigate("/homepage");
        }
      }
    } catch (err) {
      console.error('OTP verification error:', err);
      setError(getAuthApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await axios.post(`${getApiOrigin()}/api/auth/resend-login-otp`,
        { email: formData.email },
        { headers: { 'Content-Type': 'application/json' } }
      );

      if (response.data.success) {
        setOtpExpiry(Date.now() + 5 * 60 * 1000); // Reset timer
        setOtp("");
        showToast("New verification code sent to your email.", 'success');
      }
    } catch (err) {
      console.error('Resend OTP error:', err);
      setError(getAuthApiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const getOtpTimeRemaining = () => {
    if (!otpExpiry) return "0:00";
    const remaining = Math.max(0, otpExpiry - Date.now());
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  return (
    <div className="login-page">
      <SiteNav isGuest={true} />
      <section className="login-hero">
        <div className="login-overlay">
          <div className="login-content">
            {!otpStep ? (
              <>
                <h1>Log In</h1>
                <p>LogIn to browse, borrow, read, and manage your library.</p>

                <form onSubmit={handleSubmit} className="login-form">
                  {error && <p className="error-message">{error}</p>}

                  <div className="form-group">
                    <label htmlFor="email">Email</label>
                    <input
                      type="email"
                      id="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      required
                      placeholder="Enter your email"
                      autoComplete="email"
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="password">Password</label>
                    <input
                      type="password"
                      id="password"
                      name="password"
                      value={formData.password}
                      onChange={handleChange}
                      required
                      placeholder="Enter your password"
                      autoComplete="current-password"
                    />
                  </div>

                  <button
                    type="submit"
                    className="btn-primary full-width"
                    disabled={loading}
                  >
                    {loading ? "Signing in..." : "Log In"}
                  </button>

                  <p className="login-footer login-footer--muted" style={{ marginTop: '1rem' }}>
                    <Link to="/forgot-password">Forgot password?</Link>
                  </p>

                  <div className="login-divider">
                    <span>or</span>
                  </div>
                  <a href={`${getApiOrigin()}/api/auth/google`} className="btn-google">
                    <svg width="20" height="20" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                    </svg>
                    Continue with Google
                  </a>
                </form>

                <p className="login-footer">
                  Don&apos;t have an account? <Link to="/signup">Sign up here</Link>.
                </p>
                <p className="login-footer">
                  Admin? <Link to="/admin/login">Log in here</Link>.
                </p>
              </>
            ) : (
              <>
                <h1>Verify Your Identity</h1>
                <p>We&apos;ve sent a verification code to {formData.email}</p>

                <form onSubmit={handleOtpSubmit} className="login-form">
                  {error && <p className="error-message">{error}</p>}

                  <div className="form-group">
                    <label htmlFor="otp">Enter Verification Code</label>
                    <input
                      type="text"
                      id="otp"
                      value={otp}
                      onChange={handleOtpChange}
                      placeholder="000000"
                      maxLength="6"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      className="otp-input"
                      style={{ fontSize: "2rem", letterSpacing: "0.5rem", textAlign: "center" }}
                    />
                  </div>

                  <p style={{ textAlign: "center", color: "#666", fontSize: "0.9rem" }}>
                    Code expires in <strong>{getOtpTimeRemaining()}</strong>
                  </p>

                  <button
                    type="submit"
                    className="btn-primary full-width"
                    disabled={loading || otp.length !== 6}
                  >
                    {loading ? "Verifying..." : "Verify & Sign In"}
                  </button>
                </form>

                <p style={{ textAlign: "center", marginTop: "20px" }}>
                  Didn&apos;t receive the code?{" "}
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#ff6633",
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontSize: "1rem"
                    }}
                  >
                    Resend Code
                  </button>
                </p>

                <p style={{ textAlign: "center", marginTop: "10px" }}>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep(false);
                      setOtp("");
                      setError("");
                      setOtpExpiry(null);
                    }}
                    disabled={loading}
                    style={{
                      background: "none",
                      border: "none",
                      color: "#666",
                      cursor: "pointer",
                      textDecoration: "underline",
                      fontSize: "0.95rem"
                    }}
                  >
                    Back to Sign In
                  </button>
                </p>
              </>
            )}
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
};

export default LoginPage;
