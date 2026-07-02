// backend/routes/bookRoutes.js
const express = require('express');
const router = express.Router();
const {
  createBook,
  getAllBooks,
  getBookById,
  getMyBooksAsAuthor,
  getEbookAccess,
  getGenres,
  uploadEbookFile,
  updateBook,
  deleteBook,
  getAllBooksAdmin,
  getBookStats
} = require('../controllers/bookController');

const { protect, admin, authorOrAdmin } = require('../middlewares/authMiddleware');
const { uploadEbook } = require('../middlewares/uploadMiddleware');

// Public routes
router.get('/', getAllBooks);
router.get('/genres', getGenres);
// Author: own uploaded books (including pending)
router.get('/author/my-books', protect, authorOrAdmin, getMyBooksAsAuthor);
// Protected: e-book PDF/read URL only for users who paid or have ebook borrow (must be before /:id)
router.get('/:id/ebook-access', protect, getEbookAccess);
router.get('/:id', getBookById);

// Upload e-book PDF (same as adding physical book – upload file then add book with the URL)
router.post('/upload-ebook', protect, authorOrAdmin, uploadEbook.single('ebookFile'), uploadEbookFile);

// Add book: Admin or Author (authors get pending until admin approves)
router.post('/', protect, authorOrAdmin, createBook);
// Update: admin can update any; author can update own books
router.put('/:id', protect, authorOrAdmin, updateBook);
router.delete('/:id', protect, admin, deleteBook);
router.get('/admin/all', protect, admin, getAllBooksAdmin);
router.get('/admin/stats', protect, admin, getBookStats);

module.exports = router;