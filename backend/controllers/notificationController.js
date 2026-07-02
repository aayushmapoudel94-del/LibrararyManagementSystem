// backend/controllers/notificationController.js
const Notification = require('../models/notification');
const Rating = require('../models/rating');
const Borrow = require('../models/borrow');
const User = require('../models/user');

// @desc    Get all notifications for admin (newest first)
// @route   GET /api/notifications
// @access  Private (Admin only)
exports.getNotifications = async (req, res) => {
  try {
    const { limit = 50, unreadOnly } = req.query;
    const query = { $or: [{ recipient: null }, { recipient: { $exists: false } }] };
    if (unreadOnly === 'true') {
      query.readBy = { $nin: [req.user._id] };
    }
    const notifications = await Notification.find(query)
      .populate('book', 'title author coverImage isApproved')
      .populate('fromUser', 'name email')
      .sort('-createdAt')
      .limit(parseInt(limit));

    const unreadCount = await Notification.countDocuments({
      $or: [{ recipient: null }, { recipient: { $exists: false } }],
      readBy: { $nin: [req.user._id] }
    });

    res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      data: notifications
    });
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch notifications'
    });
  }
};

// @desc    Mark notification(s) as read
// @route   PUT /api/notifications/:id/read
// @access  Private (Admin only)
exports.markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }
    if (!notification.readBy.includes(req.user._id)) {
      notification.readBy.push(req.user._id);
      await notification.save();
    }
    res.status(200).json({
      success: true,
      message: 'Marked as read',
      data: notification
    });
  } catch (error) {
    console.error('Error marking notification:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update notification'
    });
  }
};

// @desc    Mark all notifications as read
// @route   PUT /api/notifications/read-all
// @access  Private (Admin only)
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { $or: [{ recipient: null }, { recipient: { $exists: false } }], readBy: { $ne: req.user._id } },
      { $push: { readBy: req.user._id } }
    );
    res.status(200).json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Error marking all as read:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update notifications'
    });
  }
};

// ========== User Notification Management ==========

// @desc    Get notifications for the logged-in user (recipient = user)
// @route   GET /api/users/me/notifications
// @access  Private
exports.getUserNotifications = async (req, res) => {
  try {
    const userId = req.user._id;
    const { limit = 50, unreadOnly } = req.query;
    const query = { recipient: userId };
    if (unreadOnly === 'true') {
      query.readBy = { $nin: [userId] };
    }
    const notifications = await Notification.find(query)
      .populate('book', 'title author coverImage')
      .sort('-createdAt')
      .limit(parseInt(limit));

    const unreadCount = await Notification.countDocuments({
      recipient: userId,
      readBy: { $nin: [userId] }
    });

    res.status(200).json({
      success: true,
      count: notifications.length,
      unreadCount,
      data: notifications
    });
  } catch (error) {
    console.error('Error fetching user notifications:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch notifications'
    });
  }
};

// @desc    Mark user notification as read
// @route   PUT /api/users/me/notifications/:id/read
// @access  Private
exports.markUserNotificationAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const notification = await Notification.findById(req.params.id);
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: 'Notification not found'
      });
    }
    if (notification.recipient?.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to modify this notification'
      });
    }
    if (!notification.readBy.includes(userId)) {
      notification.readBy.push(userId);
      await notification.save();
    }
    res.status(200).json({
      success: true,
      message: 'Marked as read',
      data: notification
    });
  } catch (error) {
    console.error('Error marking notification:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update notification'
    });
  }
};

// @desc    Mark all user notifications as read
// @route   PUT /api/users/me/notifications/read-all
// @access  Private
exports.markAllUserNotificationsAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    await Notification.updateMany(
      { recipient: userId, readBy: { $ne: userId } },
      { $push: { readBy: userId } }
    );
    res.status(200).json({
      success: true,
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Error marking all as read:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update notifications'
    });
  }
};

// ========== Admin Activity Feed ==========

// @desc    Get admin activity feed (all admin-targeted notifications)
// @route   GET /api/notifications/activity-feed
// @access  Private (Admin only)
exports.getAdminActivityFeed = async (req, res) => {
  try {
    const { limit = 100, type } = req.query;
    const query = { $or: [{ recipient: null }, { recipient: { $exists: false } }] };
    if (type && type !== 'all') {
      query.type = type;
    }
    const notifications = await Notification.find(query)
      .populate('book', 'title author coverImage category')
      .populate('fromUser', 'name email profileImage role')
      .sort('-createdAt')
      .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      count: notifications.length,
      data: notifications
    });
  } catch (error) {
    console.error('Error fetching activity feed:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch activity feed'
    });
  }
};

// @desc    Get all book reviews for admin
// @route   GET /api/notifications/admin-reviews
// @access  Private (Admin only)
exports.getAdminReviews = async (req, res) => {
  try {
    const { limit = 100 } = req.query;
    const reviews = await Rating.find({})
      .populate('user', 'name email profileImage role')
      .populate('book', 'title author coverImage category')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      count: reviews.length,
      data: reviews
    });
  } catch (error) {
    console.error('Error fetching admin reviews:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch reviews'
    });
  }
};

// @desc    Get all borrow records for admin
// @route   GET /api/notifications/admin-borrows
// @access  Private (Admin only)
exports.getAdminBorrows = async (req, res) => {
  try {
    const { limit = 100, status } = req.query;
    const query = {};
    if (status && status !== 'all') query.status = status;
    const borrows = await Borrow.find(query)
      .populate('user', 'name email profileImage')
      .populate('book', 'title author coverImage category')
      .sort('-borrowDate')
      .limit(parseInt(limit))
      .lean();

    res.status(200).json({
      success: true,
      count: borrows.length,
      data: borrows
    });
  } catch (error) {
    console.error('Error fetching admin borrows:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch borrow records'
    });
  }
};
