// backend/controllers/borrowController.js
const Borrow = require('../models/borrow');
const Book = require('../models/book');
const Notification = require('../models/notification');
const Reservation = require('../models/reservation');
const { sendBorrowSuccessNotification } = require('../config/emailConfig');

// @desc    Borrow a book
// @route   POST /api/borrow
// @access  Private
exports.borrowBook = async (req, res) => {
  try {
    const { bookId, bookType = 'physical', borrowerName, borrowerEmail, borrowerPhone, borrowerAddress, borrowerNotes } = req.body;
    const userId = req.user._id;

    // Only physical books can be borrowed
    if (bookType === 'ebook') {
      return res.status(400).json({
        success: false,
        message: 'E-books can only be purchased, not borrowed. Please buy the e-book to get access.'
      });
    }

    // Admins cannot borrow books
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admins cannot borrow books. This feature is only for regular users.'
      });
    }

    // Validate required borrow details
    if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide your name, email, phone, and address to borrow'
      });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    if (!book.isApproved) {
      return res.status(400).json({
        success: false,
        message: 'This book is not yet approved'
      });
    }

    // Check if already borrowed
    const existingBorrow = await Borrow.findOne({
      user: userId,
      book: bookId,
      status: 'borrowed'
    });

    if (existingBorrow) {
      return res.status(400).json({
        success: false,
        message: 'You have already borrowed this book'
      });
    }

    // For physical books, check availability
    if (bookType === 'physical') {
      if (book.availableCopies <= 0) {
        return res.status(400).json({
          success: false,
          message: 'No copies available for borrowing'
        });
      }
      book.availableCopies -= 1;
      book.borrowCount += 1;
      if (book.availableCopies === 0) {
        book.status = 'borrowed';
      }
      await book.save();
    }

    // Create borrow record
    const borrow = await Borrow.create({
      user: userId,
      book: bookId,
      bookType,
      borrowerName: borrowerName.trim(),
      borrowerEmail: borrowerEmail.trim(),
      borrowerPhone: borrowerPhone.trim(),
      borrowerAddress: borrowerAddress.trim(),
      borrowerNotes: borrowerNotes?.trim() || undefined,
      dueDate: bookType === 'ebook' ? null : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    });

    await borrow.populate('book', 'title author coverImage category genre');
    await borrow.populate('user', 'name email');

    // Notify user
    await Notification.create({
      type: 'borrow_confirmed',
      title: 'Book borrowed!',
      message: `You borrowed "${book.title}".${bookType === 'physical' ? ' Please return by the due date.' : ''}`,
      book: book._id,
      recipient: userId,
      link: '/my-library'
    });

    // Notify admin (recipient = null)
    const borrowerInfo = `${borrowerName} (${borrowerEmail}, ${borrowerPhone})`;
    await Notification.create({
      type: 'book_borrowed',
      title: 'New book borrowed',
      message: `${borrowerInfo} borrowed "${book.title}". Address: ${borrowerAddress}`,
      book: book._id,
      fromUser: userId,
      recipient: null,
      link: `/admin/books/${book._id}`
    });

    // Send confirmation email
    await sendBorrowSuccessNotification(borrowerEmail, borrowerName, book.title, bookType, book.isDonated);

    await Reservation.deleteMany({ user: userId, book: bookId, status: 'pending' });

    res.status(201).json({
      success: true,
      message: bookType === 'ebook' ? 'Ebook added to your library!' : 'Book borrowed successfully!',
      data: borrow
    });

  } catch (error) {
    console.error('Borrow error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to borrow book'
    });
  }
};

// @desc    Get user's borrowed books
// @route   GET /api/borrow/my-books
// @access  Private
exports.getMyBorrowedBooks = async (req, res) => {
  try {
    const userId = req.user._id;
    const borrows = await Borrow.find({ user: userId, status: 'borrowed' })
      .populate('book', 'title author coverImage category genre bookType ebookContent averageRating ratingCount')
      .sort('-borrowDate');

    // Remove duplicate books - keep only the most recent borrow for each unique book
    const seenBooks = new Set();
    const uniqueBorrows = borrows.filter((b) => {
      if (!b.book || !b.book._id) return true; // Keep entries without books
      if (seenBooks.has(b.book._id.toString())) return false; // Skip if already seen
      seenBooks.add(b.book._id.toString());
      return true;
    });

    const data = uniqueBorrows.map((b) => {
      const bo = b.toObject();
      if (bo.book) {
        bo.book.hasEbook = b.bookType === 'ebook' && !!(bo.book.ebookContent && bo.book.ebookContent.url);
        delete bo.book.ebookContent;
      }
      return bo;
    });

    res.status(200).json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    console.error('Error fetching borrowed books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch borrowed books'
    });
  }
};

// @desc    Return a book
// @route   PUT /api/borrow/:id/return
// @access  Private
exports.returnBook = async (req, res) => {
  try {
    const borrowId = req.params.id;
    const userId = req.user._id;

    const borrow = await Borrow.findById(borrowId);
    if (!borrow) {
      return res.status(404).json({
        success: false,
        message: 'Borrow record not found'
      });
    }

    if (borrow.user.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to return this book'
      });
    }

    if (borrow.status === 'returned') {
      return res.status(400).json({
        success: false,
        message: 'Book already returned'
      });
    }

    borrow.status = 'returned';
    borrow.returnDate = new Date();
    await borrow.save();

    // For physical books, update availability
    if (borrow.bookType === 'physical') {
      const book = await Book.findById(borrow.book);
      if (book) {
        book.availableCopies += 1;
        if (book.availableCopies > 0) {
          book.status = 'available';
        }
        await book.save();

        // Notify admin about the return
        try {
          await borrow.populate('user', 'name email');
          const returnerName = borrow.borrowerName || borrow.user?.name || 'A user';
          const returnerEmail = borrow.borrowerEmail || borrow.user?.email || '';
          await Notification.create({
            type: 'book_returned',
            title: 'Book returned',
            message: `${returnerName} (${returnerEmail}) returned "${book.title}". Copies now available: ${book.availableCopies}`,
            book: book._id,
            fromUser: userId,
            recipient: null,
            link: `/admin/books/${book._id}`
          });
        } catch (notifErr) {
          console.error('Failed to create return notification:', notifErr);
        }

        try {
          const next = await Reservation.findOne({ book: book._id, status: 'pending' }).sort({
            createdAt: 1
          });
          if (next) {
            await Notification.create({
              type: 'reservation_available',
              title: 'A copy is available',
              message: `Someone returned "${book.title}". Borrow soon while copies are available.`,
              book: book._id,
              recipient: next.user,
              link: `/books/${book._id}`
            });
            await Reservation.deleteOne({ _id: next._id });
          }
        } catch (waitErr) {
          console.error('Waitlist notify failed:', waitErr);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'Book returned successfully',
      data: borrow
    });

  } catch (error) {
    console.error('Return book error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to return book'
    });
  }
};
