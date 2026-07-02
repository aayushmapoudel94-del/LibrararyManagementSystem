// backend/routes/authorQuestionRoutes.js
const express = require('express');
const router = express.Router();
const {
  askAuthor,
  getMyAuthorQuestions,
  getAuthorQuestion,
  answerQuestion,
  resolveQuestion,
  deleteQuestion,
  getAuthors
} = require('../controllers/authorQuestionController');
const { protect } = require('../middlewares/authMiddleware');

// Public routes
router.get('/authors-list', getAuthors);

// Protected routes
router.post('/', protect, askAuthor);
router.get('/my-questions', protect, getMyAuthorQuestions);
router.get('/:questionId', protect, getAuthorQuestion);
router.post('/:questionId/answers', protect, answerQuestion);
router.put('/:questionId/resolve', protect, resolveQuestion);
router.delete('/:questionId', protect, deleteQuestion);

module.exports = router;
