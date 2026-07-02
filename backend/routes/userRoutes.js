// backend/routes/userRoutes.js
const express = require('express');
const router = express.Router();
const { getMe, updateProfile, updatePassword, deleteAccount, becomeAuthor, getPendingAuthors, approveAuthor, rejectAuthor } = require('../controllers/userController');
const {
  getUserNotifications,
  markUserNotificationAsRead,
  markAllUserNotificationsAsRead
} = require('../controllers/notificationController');
const { protect, admin } = require('../middlewares/authMiddleware');
const { uploadImage, uploadAuthorDocument } = require('../middlewares/uploadMiddleware');

router.use(protect);

router.get('/me', getMe);
router.post('/become-author', uploadAuthorDocument.single('authorDocument'), becomeAuthor);
router.put('/me', uploadImage.single('profileImageFile'), updateProfile);
router.put('/me/password', updatePassword);
router.delete('/me', deleteAccount);

// User notification management
router.get('/me/notifications', getUserNotifications);
router.put('/me/notifications/read-all', markAllUserNotificationsAsRead);
router.put('/me/notifications/:id/read', markUserNotificationAsRead);

// Admin author management
router.get('/admin/authors/pending', admin, getPendingAuthors);
router.put('/admin/authors/:id/approve', admin, approveAuthor);
router.put('/admin/authors/:id/reject', admin, rejectAuthor);

module.exports = router;
