const jwt = require('jsonwebtoken');
const User = require('../models/user');

// Protect routes - verify JWT token
exports.protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');

      // Get user from token (token uses userId, not id)
      req.user = await User.findById(decoded.userId || decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: 'User not found'
        });
      }

      next();
    } catch (error) {
      console.error('Auth middleware error:', error);
      
      // Handle specific JWT errors with appropriate status codes
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token expired. Please log in again.',
          code: 'TOKEN_EXPIRED',
          expiredAt: error.expiredAt
        });
      }
      
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token. Please log in again.',
          code: 'INVALID_TOKEN'
        });
      }
      
      return res.status(401).json({
        success: false,
        message: 'Not authorized, token failed'
      });
    }
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized, no token'
    });
  }
};

// Admin only middleware - Check if user is admin
exports.admin = async (req, res, next) => {
  try {
    // Re-fetch user to ensure we have latest data
    const User = require('../models/user');
    const currentUser = await User.findById(req.user._id);
    
    if (currentUser && currentUser.role === 'admin') {
      req.user = currentUser; // Update req.user with latest data
      next();
    } else {
      res.status(403).json({
        success: false,
        message: 'Not authorized as admin. Admin access only.'
      });
    }
  } catch (error) {
    res.status(403).json({
      success: false,
      message: 'Not authorized as admin'
    });
  }
};

// Author or Admin middleware
exports.authorOrAdmin = (req, res, next) => {
  if (req.user && (req.user.role === 'admin' || req.user.role === 'author')) {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'Not authorized. Author or Admin access required'
    });
  }
};

// Author only middleware
exports.author = (req, res, next) => {
  if (req.user && req.user.role === 'author') {
    next();
  } else {
    res.status(403).json({
      success: false,
      message: 'Not authorized as author'
    });
  }
};