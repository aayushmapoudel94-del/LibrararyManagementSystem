const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const passport = require('passport');
const { verifyEmailConnection } = require('./config/emailConfig');

require('./config/passport');
const app = express();

// Verify email connection on startup
verifyEmailConnection().catch(err => console.error('[email] Failed to verify:', err));

// CORS: allow localhost variants + FRONTEND_URL (forgot-password etc. fails silently in the UI if origin mismatches)
const buildAllowedOrigins = () => {
  const set = new Set([
    'http://localhost:3000',
    'http://127.0.0.1:3000'
  ]);
  const raw = process.env.FRONTEND_URL;
  if (raw) {
    try {
      set.add(new URL(raw).origin);
    } catch (_) {
      /* ignore invalid FRONTEND_URL */
    }
  }
  return set;
};
const allowedOrigins = buildAllowedOrigins();

const corsOptions = {
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    callback(null, allowedOrigins.has(origin));
  },
  credentials: true,
  optionsSuccessStatus: 200,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

app.use(cors(corsOptions));
app.use(cookieParser());

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(passport.initialize());

// Serve uploaded files (e.g. e-book PDFs) so /uploads/ebooks/xxx.pdf is accessible
const uploadsPath = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsPath));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Welcome to Library Management System API',
    version: '1.0.0',
    endpoints: {
      auth: '/api/auth',
      books: '/api/books',
      users: '/api/users',
      borrow: '/api/borrow'
    }
  });
});

// API Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/books', require('./routes/bookRoutes'));
app.use('/api/borrow', require('./routes/borrowRoutes'));
app.use('/api/donate', require('./routes/donationRoutes'));
app.use('/api/notifications', require('./routes/notificationRoutes'));
app.use('/api/purchase', require('./routes/purchaseRoutes'));
app.use('/api/ratings', require('./routes/ratingRoutes'));
app.use('/api/quotes', require('./routes/quoteRoutes'));
app.use('/api/questions', require('./routes/questionRoutes'));
app.use('/api/messages', require('./routes/messageRoutes'));
app.use('/api/author-questions', require('./routes/authorQuestionRoutes'));
app.use('/api/forum', require('./routes/forumRoutes'));
app.use('/api/thrift', require('./routes/thriftRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(err.statusCode || 500).json({ 
    success: false,
    message: err.message || 'Something went wrong!', 
    error: process.env.NODE_ENV === 'development' ? err : undefined 
  });
});

module.exports = app;
