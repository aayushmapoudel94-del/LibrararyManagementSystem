// backend/models/user.js
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide a name']
  },
  email: {
    type: String,
    required: [true, 'Please provide an email'],
    unique: true,
    lowercase: true,
    match: [
      /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/,
      'Please provide a valid email'
    ]
  },
  password: {
    type: String,
    required: function() { return !this.googleId; },
    minlength: 6,
    select: false
  },
  googleId: {
    type: String,
    sparse: true,
    unique: true
  },
  profileImage: {
    type: String,
    default: null
  },
  role: {
    type: String,
    enum: ['user', 'admin', 'author'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  // Email verification fields
  isVerified: {
    type: Boolean,
    default: false
  },
  // Signup OTP verification
  signupOtp: {
    type: String
  },
  signupOtpExpires: {
    type: Date
  },
  // Login OTP verification
  loginOtp: {
    type: String
  },
  loginOtpExpires: {
    type: Date
  },
  // Password reset fields
  passwordResetTokenHash: {
    type: String
  },
  passwordResetExpires: {
    type: Date
  },
  passwordResetOtpHash: {
    type: String
  },
  passwordResetOtpExpires: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  // Author profile (when user becomes author or applies)
  authorProfile: {
    status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
    penName: { type: String, trim: true },
    bio: { type: String, trim: true },
    website: { type: String, trim: true },
    socialLinks: {
      twitter: { type: String, trim: true },
      linkedin: { type: String, trim: true },
      goodreads: { type: String, trim: true }
    },
    documentUrl: { type: String, trim: true, default: null },
    documentName: { type: String, trim: true, default: null },
    appliedAt: { type: Date }
  }
}, {
  timestamps: true
});

// Hash password before saving (only if password is modified and exists)
userSchema.pre('save', async function(next) {
  if (!this.isModified('password') || !this.password) {
    return next();
  }
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Method to check if verification token is expired
userSchema.methods.isVerificationTokenExpired = function() {
  return this.verificationTokenExpires && Date.now() > this.verificationTokenExpires;
};

module.exports = mongoose.model('User', userSchema);