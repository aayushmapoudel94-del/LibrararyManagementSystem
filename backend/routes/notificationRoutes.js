// backend/routes/notificationRoutes.js
const express = require('express');
const router = express.Router();
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  getAdminActivityFeed,
  getAdminReviews,
  getAdminBorrows
} = require('../controllers/notificationController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.use(protect);
router.use(admin);

router.get('/', getNotifications);
router.put('/read-all', markAllAsRead);
router.put('/:id/read', markAsRead);

// Admin activity / data endpoints
router.get('/activity-feed', getAdminActivityFeed);
router.get('/admin-reviews', getAdminReviews);
router.get('/admin-borrows', getAdminBorrows);

module.exports = router;
