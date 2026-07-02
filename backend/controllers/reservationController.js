const Reservation = require('../models/reservation');
const Book = require('../models/book');
const Borrow = require('../models/borrow');
const Notification = require('../models/notification');

// @desc    Join waitlist when no physical copies are available
// @route   POST /api/reservations
// @access  Private (non-admin)
exports.createReservation = async (req, res) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({ success: false, message: 'Admins use inventory tools instead of the waitlist.' });
    }

    const { bookId } = req.body;
    if (!bookId) {
      return res.status(400).json({ success: false, message: 'Book ID is required.' });
    }

    const book = await Book.findById(bookId).select(
      'title bookType availableCopies isApproved status'
    );
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found.' });
    }

    const bt = book.bookType || 'physical';
    if (bt === 'ebook') {
      return res.status(400).json({
        success: false,
        message: 'Waitlist applies to physical copies only. Purchase the e-book for digital access.'
      });
    }

    if (!book.isApproved) {
      return res.status(400).json({ success: false, message: 'This book is not approved yet.' });
    }

    if ((book.availableCopies || 0) > 0) {
      return res.status(400).json({
        success: false,
        message: 'Copies are available — borrow or buy instead of joining the waitlist.'
      });
    }

    const activeBorrow = await Borrow.findOne({
      user: req.user._id,
      book: bookId,
      status: 'borrowed'
    });
    if (activeBorrow) {
      return res.status(400).json({
        success: false,
        message: 'You already have this book borrowed.'
      });
    }

    const existing = await Reservation.findOne({
      user: req.user._id,
      book: bookId,
      status: 'pending'
    });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'You are already on the waitlist for this book.'
      });
    }

    const reservation = await Reservation.create({
      user: req.user._id,
      book: bookId,
      status: 'pending'
    });
    await reservation.populate('book', 'title author coverImage');

    res.status(201).json({
      success: true,
      message: `You are on the waitlist for "${book.title}". We will notify you when a copy is returned.`,
      data: reservation
    });
  } catch (error) {
    console.error('createReservation:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to join waitlist.' });
  }
};

// @desc    My waitlist entries
// @route   GET /api/reservations/my
// @access  Private
exports.getMyReservations = async (req, res) => {
  try {
    const list = await Reservation.find({ user: req.user._id, status: 'pending' })
      .populate('book', 'title author coverImage availableCopies bookType')
      .sort('-createdAt');

    res.status(200).json({ success: true, count: list.length, data: list });
  } catch (error) {
    console.error('getMyReservations:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to load reservations.' });
  }
};

// @desc    Leave waitlist
// @route   DELETE /api/reservations/:id
// @access  Private
exports.cancelReservation = async (req, res) => {
  try {
    const r = await Reservation.findById(req.params.id);
    if (!r || r.user.toString() !== req.user._id.toString()) {
      return res.status(404).json({ success: false, message: 'Reservation not found.' });
    }
    if (r.status !== 'pending') {
      return res.status(400).json({ success: false, message: 'Reservation is no longer active.' });
    }
    r.status = 'cancelled';
    await r.save();
    res.status(200).json({ success: true, message: 'Removed from waitlist.' });
  } catch (error) {
    console.error('cancelReservation:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to cancel.' });
  }
};
