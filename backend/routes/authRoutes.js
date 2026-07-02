// backend/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const passport = require('passport');
const {
  signup,
  verifySignupOtp,
  resendSignupOtp,
  login,
  verifyLoginOtp,
  resendLoginOtp,
  verifyEmail,
  resendVerificationEmail,
  googleCallback,
  forgotPassword,
  resetPassword,
  refreshToken
} = require('../controllers/authcontrollers');

// Public routes
router.post('/register', signup);
router.post('/verify-signup-otp', verifySignupOtp);
router.post('/resend-signup-otp', resendSignupOtp);
router.post('/login', login);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

// OTP routes (Public)
router.post('/verify-login-otp', verifyLoginOtp);
router.post('/resend-login-otp', resendLoginOtp);

// Email verification routes (Public - Kept for backward compatibility)
router.get('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationEmail);

// Token refresh route (Public - no auth needed, token is in header)
router.post('/refresh-token', refreshToken);

// Google OAuth - only if configured
const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
let FRONTEND_URL = 'http://localhost:3000';
try {
  FRONTEND_URL = new URL(process.env.FRONTEND_URL || FRONTEND_URL).origin;
} catch (_) {}
if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  // Support ?as=author so any Gmail/Google user can sign up or log in as author
  router.get('/google', (req, res, next) => {
    if (req.query.as === 'author') {
      res.cookie('oauth_signup_as', 'author', { maxAge: 5 * 60 * 1000, httpOnly: true, sameSite: 'lax' });
    }
    passport.authenticate('google', { scope: 'openid profile email' })(req, res, next);
  });
  router.get(
    '/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: `${FRONTEND_URL}/login?error=google_auth_failed` }),
    googleCallback
  );
} else {
  router.get('/google', (req, res) => {
    res.redirect(`${FRONTEND_URL}/login?error=google_not_configured`);
  });
}

module.exports = router;