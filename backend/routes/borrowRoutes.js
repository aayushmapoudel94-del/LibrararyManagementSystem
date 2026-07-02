// backend/routes/borrowRoutes.js
const express = require('express');
const router = express.Router();
const {
  borrowBook,
  getMyBorrowedBooks,
  returnBook
} = require('../controllers/borrowController');
const { protect } = require('../middlewares/authMiddleware');

// All routes are protected
router.post('/', protect, borrowBook);
router.get('/my-books', protect, getMyBorrowedBooks);
router.put('/:id/return', protect, returnBook);

module.exports = router;
