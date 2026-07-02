// backend/controllers/authcontrollers.js - FIXED VERSION
const crypto = require('crypto');
const User = require('../models/user');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendLoginSuccessEmail,
  sendLoginOtpEmail,
  sendSignupOtpEmail
} = require('../config/emailConfig');

function queueLoginSuccessEmail(email, name, signInMethod) {
  sendLoginSuccessEmail(email, name, signInMethod).catch((err) =>
    console.warn('[email] Login success email skipped or failed:', err.message)
  );
}

function getFrontendOrigin() {
  try {
    return new URL(process.env.FRONTEND_URL || 'http://localhost:3000').origin;
  } catch {
    return 'http://localhost:3000';
  }
}

const FORGOT_PASSWORD_GENERIC =
  'If an account exists for that email, you will receive a reset link and verification code shortly.';

// SIGNUP - With OTP Verification
const signup = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    // Always sign up as 'user' - users can become authors later via Become Author
    const role = 'user';

    console.log('Signup attempt:', { name, email, role });

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Generate 6-digit signup OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    console.log('Generated signup OTP');

    // Create new user
    const newUser = new User({
      name,
      email,
      password, // Model's pre-save hook will hash this
      role,
      isVerified: false,
      signupOtp: otpHash,
      signupOtpExpires: Date.now() + 5 * 60 * 1000 // 5 minutes
    });

    await newUser.save();
    console.log('User created in database');

    // Send OTP email
    const mailResult = await sendSignupOtpEmail(email, name, otp);
    if (!mailResult.success) {
      console.error('Signup OTP email failed:', mailResult.error);
      // Clear OTP so user can retry
      newUser.signupOtp = null;
      newUser.signupOtpExpires = null;
      await newUser.save();
      return res.status(503).json({
        success: false,
        message: 'Could not send verification code. Please try again later.',
        detail: process.env.NODE_ENV === 'development' ? mailResult.error : undefined
      });
    }

    console.log('Signup OTP sent to:', email);

    res.status(201).json({
      success: true,
      otpSent: true,
      message: 'Signup successful! Verification code sent to your email. Please check your inbox.',
      data: {
        userId: newUser._id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role
      }
    });

  } catch (error) {
    console.error('Signup error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'An account with this email already exists.'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Error during signup. Please try again.'
    });
  }
};

// VERIFY SIGNUP OTP
const verifySignupOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are required'
      });
    }

    const user = await User.findOne({ email }).select('+signupOtp +signupOtpExpires');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User not found'
      });
    }

    // Check if OTP exists and hasn't expired
    if (!user.signupOtp || !user.signupOtpExpires || user.signupOtpExpires < Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please sign up again to get a new code.',
        otpExpired: true
      });
    }

    // Verify OTP
    const isOtpValid = await bcrypt.compare(String(otp).trim(), user.signupOtp);
    if (!isOtpValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid verification code. Please try again.'
      });
    }

    // Mark user as verified and clear OTP
    user.isVerified = true;
    user.signupOtp = null;
    user.signupOtpExpires = null;
    await user.save();

    console.log('Signup OTP verified for:', email);

    res.status(200).json({
      success: true,
      message: 'Email verified successfully! You can now login.',
      data: {
        email: user.email,
        name: user.name
      }
    });

  } catch (error) {
    console.error('Signup OTP verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying code. Please try again.'
    });
  }
};

// RESEND SIGNUP OTP
const resendSignupOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email });
    if (!user || user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'User not found or already verified'
      });
    }

    // Generate new OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    user.signupOtp = otpHash;
    user.signupOtpExpires = Date.now() + 5 * 60 * 1000;
    await user.save();

    const mailResult = await sendSignupOtpEmail(user.email, user.name, otp);
    if (!mailResult.success) {
      return res.status(503).json({
        success: false,
        message: 'Could not send verification code. Please try again later.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'A new verification code has been sent to your email.'
    });

  } catch (error) {
    console.error('Resend signup OTP error:', error);
    res.status(500).json({ success: false, message: 'Error resending code' });
  }
};

// VERIFY EMAIL (kept for backward compatibility, but not used in new flow)
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;
    console.log('Verification attempt');

    if (!token) {
      console.log('No token provided');
      return res.status(400).json({
        success: false,
        message: 'Verification token is required'
      });
    }

    // Verify token
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
      console.log('Token decoded:', decoded.email);
    } catch (error) {
      console.log('Token verification failed:', error.message);
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification token'
      });
    }

    // Find user with this token
    const user = await User.findOne({
      email: decoded.email,
      verificationToken: token,
      verificationTokenExpires: { $gt: Date.now() }
    });

    if (!user) {
      console.log('User not found or token expired');
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification token'
      });
    }

    console.log('User found:', user.email);

    // Update user as verified
    user.isVerified = true;
    user.verificationToken = undefined;
    user.verificationTokenExpires = undefined;
    await user.save();

    console.log('Email verified successfully!');

    res.status(200).json({
      success: true,
      message: 'Email verified successfully! You can now login.'
    });

  } catch (error) {
    console.error('Email verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying email. Please try again.'
    });
  }
};

// LOGIN - Step 1: Validate credentials, send OTP
const login = async (req, res) => {
  try {
    const email = (req.body.email || '').trim().toLowerCase();
    const password = req.body.password;

    console.log(' Login attempt for:', email);

    // Find user by email (any email); role comes from DB — authors get author dashboard
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      console.log(' User not found');
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if email is verified
    if (!user.isVerified) {
      console.log(' Email not verified');
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in',
        emailVerified: false
      });
    }

    // Check password using the model's comparePassword method
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      console.log(' Invalid password');
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if user is active
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated'
      });
    }

    // Bypassing OTP for administrator logins (admin role or default admin email)
    const isAdmin = (user.role && String(user.role).toLowerCase() === 'admin') || 
                    (user.email && String(user.email).toLowerCase() === 'admin@example.com');
    
    console.log(`[login] Login attempt for ${user.email}. Role: ${user.role}. Admin bypass: ${isAdmin}`);

    if (isAdmin) {
      console.log(' Admin login - bypassing OTP for:', email);

      // Generate login token immediately for admin
      const token = jwt.sign(
        { userId: user._id, email: user.email, role: user.role },
        process.env.JWT_SECRET || 'your-secret-key',
        { expiresIn: '7d' }
      );

      queueLoginSuccessEmail(user.email, user.name, 'email');

      return res.status(200).json({
        success: true,
        message: 'Login successful (Admin Bypass)',
        data: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          token: token,
          profileImage: user.profileImage || null
        }
      });
    }

    // Regular users still require OTP for security
    // Generate 6-digit OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    // Store OTP in DB (expires in 5 minutes)
    user.loginOtp = otpHash;
    user.loginOtpExpires = Date.now() + 5 * 60 * 1000;
    await user.save();

    // Send OTP email
    const mailResult = await sendLoginOtpEmail(user.email, user.name, otp);
    if (!mailResult.success) {
      console.error('Login OTP email failed:', mailResult.error);
      // Clear OTP so user can retry
      user.loginOtp = null;
      user.loginOtpExpires = null;
      await user.save();
      return res.status(503).json({
        success: false,
        message: 'Could not send verification code. Please try again later.',
        detail: process.env.NODE_ENV === 'development' ? mailResult.error : undefined
      });
    }

    console.log(' Login OTP sent to:', email);

    // Return success with otpRequired flag (no token yet for regular users)
    res.status(200).json({
      success: true,
      otpRequired: true,
      message: 'Verification code sent to your email. Please check your inbox.',
      data: {
        email: user.email,
        name: user.name
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Error during login. Please try again.'
    });
  }
};

// LOGIN - Step 2: Verify OTP and issue token
const verifyLoginOtp = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        success: false,
        message: 'Email and verification code are required'
      });
    }

    const user = await User.findOne({ email }).select('+loginOtp +loginOtpExpires');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid verification code'
      });
    }

    // Check if OTP exists and hasn't expired
    if (!user.loginOtp || !user.loginOtpExpires || user.loginOtpExpires < Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Verification code has expired. Please sign in again to get a new code.',
        otpExpired: true
      });
    }

    // Verify OTP
    const isOtpValid = await bcrypt.compare(String(otp).trim(), user.loginOtp);
    if (!isOtpValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid verification code. Please try again.'
      });
    }

    // Clear OTP
    user.loginOtp = null;
    user.loginOtpExpires = null;
    await user.save();

    console.log('Login OTP verified', { email: user.email, role: user.role });

    queueLoginSuccessEmail(user.email, user.name, 'email');

    // Generate login token
    const token = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        token: token,
        profileImage: user.profileImage || null
      }
    });

  } catch (error) {
    console.error('OTP verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying code. Please try again.'
    });
  }
};

// RESEND LOGIN OTP
const resendLoginOtp = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email });
    if (!user) {
      // Don't reveal if user exists
      return res.status(200).json({ success: true, message: 'If an account exists, a new code has been sent.' });
    }

    // Generate new OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    user.loginOtp = otpHash;
    user.loginOtpExpires = Date.now() + 5 * 60 * 1000;
    await user.save();

    const mailResult = await sendLoginOtpEmail(user.email, user.name, otp);
    if (!mailResult.success) {
      return res.status(503).json({
        success: false,
        message: 'Could not send verification code. Please try again.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'A new verification code has been sent to your email.'
    });

  } catch (error) {
    console.error('Resend login OTP error:', error);
    res.status(500).json({ success: false, message: 'Error resending code' });
  }
};

// RESEND VERIFICATION EMAIL
const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.isVerified) {
      return res.status(400).json({
        success: false,
        message: 'Email is already verified'
      });
    }

    // Generate new verification token
    const verificationToken = jwt.sign(
      { email },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '24h' }
    );

    const mailResult = await sendVerificationEmail(email, verificationToken, user.name);
    if (!mailResult.success) {
      console.error('Resend verification email failed:', mailResult.error);
      return res.status(503).json({
        success: false,
        message:
          'Could not send the verification email. Check backend EMAIL_USER / Gmail App Password and restart the server.',
        detail: process.env.NODE_ENV === 'development' ? mailResult.error : undefined
      });
    }

    user.verificationToken = verificationToken;
    user.verificationTokenExpires = Date.now() + 24 * 60 * 60 * 1000;
    await user.save();

    res.status(200).json({
      success: true,
      message: 'Verification email sent successfully'
    });

  } catch (error) {
    console.error('Resend verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resending verification email'
    });
  }
};

// Google OAuth - users sign in as regular users; they can become authors via Become Author
const googleCallback = async (req, res) => {
  const jwt = require('jsonwebtoken');
  let FRONTEND_URL = 'http://localhost:3000';
  try {
    FRONTEND_URL = new URL(process.env.FRONTEND_URL || FRONTEND_URL).origin;
  } catch (_) { }
  const user = req.user;
  if (!user) {
    return res.redirect(`${FRONTEND_URL}/login?error=google_auth_failed`);
  }
  const token = jwt.sign(
    { userId: user._id, email: user.email, role: user.role },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: '7d' }
  );
  const params = new URLSearchParams({ token });
  params.set('name', user.name || '');
  params.set('email', user.email || '');
  params.set('role', user.role || 'user');
  params.set('_id', String(user._id));
  if (user.profileImage) params.set('profileImage', user.profileImage);
  queueLoginSuccessEmail(user.email, user.name, 'Google');
  res.redirect(`${FRONTEND_URL}/auth/callback?${params.toString()}`);
};

const forgotPassword = async (req, res) => {
  try {
    const raw = (req.body.email || '').trim().toLowerCase();
    if (!raw) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: raw }).select('+password googleId name');

    if (!user) {
      return res.status(200).json({ success: true, message: FORGOT_PASSWORD_GENERIC });
    }

    if (user.googleId && !user.password) {
      return res.status(200).json({ success: true, message: FORGOT_PASSWORD_GENERIC });
    }

    const resetToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const otpHash = await bcrypt.hash(otp, 10);

    user.passwordResetTokenHash = tokenHash;
    user.passwordResetExpires = Date.now() + 60 * 60 * 1000;
    user.passwordResetOtpHash = otpHash;
    user.passwordResetOtpExpires = Date.now() + 15 * 60 * 1000;
    await user.save();

    const resetUrl = `${getFrontendOrigin()}/reset-password?token=${encodeURIComponent(resetToken)}`;
    const mailResult = await sendPasswordResetEmail(user.email, user.name, resetUrl, otp);
    if (!mailResult.success) {
      console.error('Password reset email failed:', mailResult.error);
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[password reset debug] returning reset link and OTP for local testing');
        return res.status(200).json({
          success: true,
          message: FORGOT_PASSWORD_GENERIC,
          debug: {
            resetUrl,
            otp
          }
        });
      }
      user.passwordResetTokenHash = null;
      user.passwordResetExpires = null;
      user.passwordResetOtpHash = null;
      user.passwordResetOtpExpires = null;
      await user.save();
      return res.status(503).json({
        success: false,
        message:
          'We could not send the reset email. Check the backend terminal for details. ' +
          'Set EMAIL_USER to your Gmail address and EMAIL_PASSWORD to a Gmail App Password ' +
          '(not your normal password). See: https://support.google.com/accounts/answer/185833',
        detail: process.env.NODE_ENV === 'development' ? mailResult.error : undefined
      });
    }

    return res.status(200).json({ success: true, message: FORGOT_PASSWORD_GENERIC });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong. Please try again later.'
    });
  }
};

const resetPassword = async (req, res) => {
  try {
    const { token, email, otp, password, confirmPassword } = req.body;

    if (!password || String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Passwords do not match' });
    }

    let user;

    if (token) {
      const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
      user = await User.findOne({
        passwordResetTokenHash: tokenHash,
        passwordResetExpires: { $gt: Date.now() }
      }).select('+password');
    } else if (email && otp !== undefined && otp !== null && String(otp).trim() !== '') {
      const norm = String(email).trim().toLowerCase();
      user = await User.findOne({ email: norm }).select('+password +passwordResetOtpHash');
      if (!user || !user.passwordResetOtpHash) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired verification code. Request a new reset email.'
        });
      }
      const otpOk = await bcrypt.compare(String(otp).trim(), user.passwordResetOtpHash);
      if (!otpOk || !user.passwordResetOtpExpires || user.passwordResetOtpExpires < Date.now()) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or expired verification code. Request a new reset email.'
        });
      }
    } else {
      return res.status(400).json({
        success: false,
        message: 'Use the link from your email, or enter your email and the 6-digit code.'
      });
    }

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset link. Request a new password reset.'
      });
    }

    user.password = password;
    user.passwordResetTokenHash = null;
    user.passwordResetExpires = null;
    user.passwordResetOtpHash = null;
    user.passwordResetOtpExpires = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Your password has been updated. You can sign in now.'
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not reset password. Please try again.'
    });
  }
};

// Refresh expired JWT token
const refreshToken = async (req, res) => {
  try {
    const expiredToken = req.headers.authorization?.split(' ')[1];
    
    if (!expiredToken) {
      return res.status(400).json({
        success: false,
        message: 'Token is required'
      });
    }

    // Verify the expired token without checking expiration
    let decoded;
    try {
      decoded = jwt.verify(expiredToken, process.env.JWT_SECRET || 'your-secret-key');
    } catch (error) {
      // If it's expired, we can still get the decoded value
      if (error.name === 'TokenExpiredError') {
        decoded = jwt.decode(expiredToken);
      } else {
        return res.status(401).json({
          success: false,
          message: 'Invalid token. Please log in again.',
          code: 'INVALID_TOKEN'
        });
      }
    }

    // Get fresh user data from database
    const user = await User.findById(decoded.userId || decoded.id);

    if (!user || !user.isActive) {
      return res.status(401).json({
        success: false,
        message: 'User not found or account is inactive'
      });
    }

    // Generate new token with extended expiration
    const newToken = jwt.sign(
      { userId: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'your-secret-key',
      { expiresIn: '7d' }
    );

    console.log(`[refreshToken] Token refreshed for user: ${user.email}`);

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        token: newToken,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          profileImage: user.profileImage || null
        }
      }
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({
      success: false,
      message: 'Could not refresh token. Please log in again.'
    });
  }
};

module.exports = {
  signup,
  verifySignupOtp,
  resendSignupOtp,
  verifyEmail,
  login,
  verifyLoginOtp,
  resendLoginOtp,
  resendVerificationEmail,
  googleCallback,
  forgotPassword,
  resetPassword,
  refreshToken
};