// backend/routes/quoteRoutes.js
const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  createQuote,
  getAllQuotes,
  getQuotesByBook,
  likeQuote,
  deleteQuote
} = require('../controllers/quoteController');

// Public routes
router.get('/', getAllQuotes);
router.get('/book/:bookId', getQuotesByBook);

// Private routes
router.post('/', protect, createQuote);
router.post('/:quoteId/like', protect, likeQuote);
router.delete('/:quoteId', protect, deleteQuote);

module.exports = router;
