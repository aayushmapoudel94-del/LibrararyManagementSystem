import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import SiteNav from "./SiteNav.jsx";
import SiteFooter from "./SiteFooter.jsx";
import { showToast } from "./Toast.jsx";
import { getApiOrigin, getApiBaseUrl } from "../utils/apiBase.js";

const SignupPage = () => {
  const [formData, setFormData] = useState({
    name: '', 
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [otpExpiry, setOtpExpiry] = useState(null);
  const [success, setSuccess] = useState(false);
  const navigate = useNavigate();
  const API_BASE = getApiBaseUrl();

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

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleOtpChange = (e) => {
    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
    setError("");
  };

  // Step 1: Submit signup form
  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess(false);

    // Read from the form DOM
    const form = e.currentTarget;
    const fd = new FormData(form);
    const name = String(fd.get('name') ?? '').trim();
    const email = String(fd.get('email') ?? '').trim();
    const password = String(fd.get('password') ?? '').trim();
    const confirmPassword = String(fd.get('confirmPassword') ?? '').trim();

    if (!name || !email || !password) {
      setError('Please fill in all fields');
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords don't match!");
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      setLoading(false);
      return;
    }

    try {
      const response = await axios.post(`${API_BASE}/auth/register`, {
        name,
        email,
        password,
      }, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.data.success && response.data.otpSent) {
        setFormData({ ...formData, email });
        setOtpStep(true);
        setOtpExpiry(Date.now() + 5 * 60 * 1000); // 5 minutes
        showToast('Verification code sent to your email. Please check your inbox.', 'info');
      }
    } catch (err) {
      console.error('Signup error:', err.response?.data || err.message);
      const data = err.response?.data;
      const rawMsg =
        data && typeof data === 'object' && data.message
          ? data.detail
            ? `${data.message} (${data.detail})`
            : data.message
          : typeof data === 'string'
            ? data
            : err.message || (err.response?.status ? `Request failed (${err.response.status})` : '');
      setError(rawMsg || 'Signup failed. Please try again.');
      setSuccess(false);
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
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
      const response = await axios.post(`${API_BASE}/auth/verify-signup-otp`, {
        email: formData.email,
        otp: otp
      }, {
        headers: { 'Content-Type': 'application/json' }
      });

      if (response.data.success) {
        showToast('Email verified successfully! You can now login.', 'success');
        setTimeout(() => navigate('/login'), 2000);
      }
    } catch (err) {
      console.error('OTP verification error:', err);
      const errorMsg = err.response?.data?.message || 'Verification failed. Please try again.';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    setLoading(true);
    setError("");

    try {
      await axios.post(`${API_BASE}/auth/resend-signup-otp`, {
        email: formData.email
      });
      setOtpExpiry(Date.now() + 5 * 60 * 1000);
      showToast('New verification code sent to your email.', 'info');
    } catch (err) {
      console.error('Resend OTP error:', err);
      setError('Failed to resend code. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="signup-page">
      <SiteNav isGuest={true} />
      <section className="signup-hero">
        <div className="signup-overlay">
          <div className="signup-content">
            <h1>{otpStep ? "Verify Your Email" : "Create Your Account"}</h1>
            <p>{otpStep 
              ? "Enter the verification code we sent to your email." 
              : "Join BookNest to browse, borrow, and read. You can become an author later from your dashboard."}</p>

            {!otpStep ? (
              // Step 1: Signup Form
              <form onSubmit={handleSubmit} className="signup-form">
                {error && <div className="error-message"> {error}</div>}

                <div className="form-group">
                  <label htmlFor="name">Full Name</label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    required
                    placeholder="Enter your full name"
                    autoComplete="name"
                    disabled={loading}
                  />
                </div>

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
                    autoComplete="username"
                    disabled={loading}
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
                    onInput={handleChange}
                    autoComplete="new-password"
                    required
                    placeholder="Create a password (min 6 characters)"
                    disabled={loading}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="confirmPassword">Confirm Password</label>
                  <input
                    type="password"
                    id="confirmPassword"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    onInput={handleChange}
                    autoComplete="new-password"
                    required
                    placeholder="Confirm your password"
                    disabled={loading}
                  />
                </div>

                <button
                  type="submit"
                  className="btn-primary full-width"
                  disabled={loading}
                >
                  {loading ? "Creating Account..." : "Create Account"}
                </button>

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
            ) : (
              // Step 2: OTP Verification
              <form onSubmit={handleOtpSubmit} className="signup-form">
                {error && <div className="error-message"> {error}</div>}

                <div style={{ 
                  background: '#f0f7ff', 
                  padding: '15px', 
                  borderRadius: '5px', 
                  marginBottom: '20px',
                  textAlign: 'center'
                }}>
                  <p style={{ margin: '0', color: '#666', fontSize: '14px' }}>
                    Verification code sent to<br />
                    <strong>{formData.email}</strong>
                  </p>
                </div>

                <div className="form-group">
                  <label htmlFor="otp">6-Digit Verification Code</label>
                  <input
                    type="text"
                    id="otp"
                    value={otp}
                    onChange={handleOtpChange}
                    maxLength="6"
                    autoFocus
                    required
                    style={{
                      fontSize: '20px',
                      letterSpacing: '5px',
                      textAlign: 'center',
                      fontFamily: 'monospace'
                    }}
                    placeholder="000000"
                    disabled={loading}
                  />
                </div>

                {otpExpiry && (
                  <div style={{ 
                    textAlign: 'center', 
                    fontSize: '12px', 
                    color: '#999',
                    marginBottom: '20px'
                  }}>
                    Code expires in {Math.ceil((otpExpiry - Date.now()) / 1000)}s
                  </div>
                )}

                <button
                  type="submit"
                  className="btn-primary full-width"
                  disabled={loading || !otp}
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>

                <div style={{ marginTop: '15px', textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={loading}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#667eea',
                      cursor: loading ? 'not-allowed' : 'pointer',
                      textDecoration: 'underline',
                      fontSize: '14px',
                      opacity: loading ? 0.5 : 1
                    }}
                  >
                    Resend Code
                  </button>
                </div>

                <div style={{ marginTop: '15px', textAlign: 'center' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setOtpStep(false);
                      setOtp("");
                      setError("");
                      setOtpExpiry(null);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#666',
                      cursor: 'pointer',
                      textDecoration: 'underline',
                      fontSize: '14px'
                    }}
                  >
                    Back to Sign Up
                  </button>
                </div>
              </form>
            )}

            <p className="signup-footer">
              Already have an account? <Link to="/login">Log in here</Link>.
            </p>
          </div>
        </div>
      </section>
      <SiteFooter />
    </div>
  );
};

export default SignupPage;
