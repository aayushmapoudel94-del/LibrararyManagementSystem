// backend/middlewares/adminSecurity.js
const User = require('../models/user');

// Middleware to ensure only one admin exists
exports.ensureSingleAdmin = async (req, res, next) => {
  try {
    // Count existing admins
    const adminCount = await User.countDocuments({ role: 'admin' });
    
    // If trying to create another admin and one already exists
    if (adminCount > 0 && req.body.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only one admin account is allowed. An admin already exists.'
      });
    }
    
    next();
  } catch (error) {
    console.error('Admin security check error:', error);
    next();
  }
};

// Check if admin exists before allowing admin creation
exports.checkAdminExists = async (req, res, next) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    
    if (adminCount > 0) {
      return res.status(403).json({
        success: false,
        message: 'Admin account already exists. Only one admin is allowed.'
      });
    }
    
    next();
  } catch (error) {
    console.error('Admin check error:', error);
    next();
  }
};
