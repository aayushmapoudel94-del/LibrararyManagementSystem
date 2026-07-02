// backend/routes/forumRoutes.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const forumController = require('../controllers/forumController');

// Public routes
router.get('/', forumController.getPosts);
router.get('/books/search', protect, forumController.searchBooks);
router.get('/:id', forumController.getPost);

// Protected routes (must be logged in)
router.post('/', protect, forumController.createPost);
router.put('/:id', protect, forumController.updatePost);
router.delete('/:id', protect, forumController.deletePost);

// Voting
router.post('/:id/like', protect, forumController.toggleLike);
router.post('/:id/dislike', protect, forumController.toggleDislike);

// Comments
router.post('/:id/comments', protect, forumController.addComment);
router.delete('/:id/comments/:commentId', protect, forumController.deleteComment);
router.post('/:id/comments/:commentId/like', protect, forumController.toggleCommentLike);

module.exports = router;
