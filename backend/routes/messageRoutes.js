// backend/routes/messageRoutes.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  sendMessage,
  getConversation,
  getInbox,
  markAsRead,
  deleteMessage
} = require('../controllers/messageController');

// All message routes require authentication
router.use(protect);

router.post('/send', sendMessage);
router.get('/inbox', getInbox);
router.get('/conversation/:userId', getConversation);
router.put('/:messageId/read', markAsRead);
router.delete('/:messageId', deleteMessage);

module.exports = router;
