// backend/routes/questionRoutes.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  createQuestion,
  getAllQuestions,
  getQuestion,
  addAnswer,
  resolveQuestion,
  likeQuestion,
  deleteQuestion
} = require('../controllers/questionController');

// Public routes
router.get('/', getAllQuestions);
router.get('/:questionId', getQuestion);

// Private routes
router.post('/', protect, createQuestion);
router.post('/:questionId/answers', protect, addAnswer);
router.post('/:questionId/like', protect, likeQuestion);
router.put('/:questionId/resolve', protect, resolveQuestion);
router.delete('/:questionId', protect, deleteQuestion);

module.exports = router;
