// backend/controllers/ratingController.js
const mongoose = require('mongoose');
const Rating = require('../models/rating');
const Book = require('../models/book');
const Notification = require('../models/notification');
const User = require('../models/user');

// Recalculate and update book's averageRating and ratingCount
async function updateBookRatingStats(bookId) {
  const bid = mongoose.Types.ObjectId.isValid(bookId) ? new mongoose.Types.ObjectId(bookId) : bookId;
  const stats = await Rating.aggregate([
    { $match: { book: bid } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  const avg = stats[0] ? Math.round(stats[0].avg * 10) / 10 : 0;
  const count = stats[0] ? stats[0].count : 0;
  await Book.findByIdAndUpdate(bookId, { averageRating: avg, ratingCount: count });
}

// @desc    Submit or update rating for a book
// @route   POST /api/ratings
// @access  Private
exports.submitRating = async (req, res) => {
  try {
    const { bookId, rating: ratingValue, comment } = req.body;
    const userId = req.user._id;

    const ratingNum = Math.round(Number(ratingValue));
    if (!bookId || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid bookId and rating (1–5)'
      });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    let ratingDoc = await Rating.findOne({ user: userId, book: bookId });
    if (ratingDoc) {
      ratingDoc.rating = ratingNum;
      ratingDoc.comment = (comment && String(comment).trim()) || undefined;
      await ratingDoc.save();
    } else {
      ratingDoc = await Rating.create({
        user: userId,
        book: bookId,
        rating: ratingNum,
        comment: (comment && String(comment).trim()) || undefined
      });
    }

    await updateBookRatingStats(bookId);

    const updatedBook = await Book.findById(bookId).select('averageRating ratingCount');

    // Notify admin about the new review
    try {
      const reviewer = await User.findById(userId).select('name email');
      const starLabel = '★'.repeat(ratingNum) + '☆'.repeat(5 - ratingNum);
      const commentPart = comment && String(comment).trim()
        ? ` — "${String(comment).trim().slice(0, 100)}${String(comment).trim().length > 100 ? '…' : ''}"`
        : '';
      await Notification.create({
        type: 'book_reviewed',
        title: 'New book review submitted',
        message: `${reviewer?.name || 'A user'} (${reviewer?.email || ''}) rated "${book.title}" ${ratingNum}/5 ${starLabel}${commentPart}`,
        book: book._id,
        fromUser: userId,
        recipient: null,
        link: `/admin/books/${book._id}`
      });
    } catch (notifErr) {
      console.error('Failed to create review notification:', notifErr);
    }

    res.status(200).json({
      success: true,
      message: 'Rating saved',
      data: {
        rating: ratingDoc.rating,
        comment: ratingDoc.comment,
        book: { averageRating: updatedBook.averageRating, ratingCount: updatedBook.ratingCount }
      }
    });
  } catch (error) {
    console.error('Submit rating error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to save rating'
    });
  }
};

// @desc    Get current user's ratings (for dashboard – map by bookId)
// @route   GET /api/ratings/my
// @access  Private
exports.getMyRatings = async (req, res) => {
  try {
    const userId = req.user._id;
    const ratings = await Rating.find({ user: userId })
      .select('book rating comment')
      .lean();

    const byBook = {};
    ratings.forEach((r) => {
      byBook[r.book.toString()] = { rating: r.rating, comment: r.comment };
    });

    res.status(200).json({
      success: true,
      data: byBook
    });
  } catch (error) {
    console.error('Get my ratings error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch ratings'
    });
  }
};
