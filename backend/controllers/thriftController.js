// backend/controllers/thriftController.js
const Thrift = require('../models/thrift');
const Book = require('../models/book');
const FIXED_THRIFT_PRICE = 50;

// @desc    Borrow or Purchase thrift book
// @route   POST /api/thrift
// @access  Private
exports.thriftAction = async (req, res) => {
  try {
    const { bookId, action } = req.body; // action: 'borrowed' or 'purchased'
    const userId = req.user._id;

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    if (!book.isThrift) {
      return res.status(400).json({
        success: false,
        message: 'This book is not available for thrift'
      });
    }

    if (!book.isApproved) {
      return res.status(400).json({
        success: false,
        message: 'This book is not yet approved'
      });
    }

    if (action === 'borrowed') {
      if (!book.canBorrowThrift) {
        return res.status(400).json({
          success: false,
          message: 'This thrift book cannot be borrowed'
        });
      }

      // Check if already borrowed
      const existingThrift = await Thrift.findOne({
        user: userId,
        book: bookId,
        action: 'borrowed',
        status: 'active'
      });

      if (existingThrift) {
        return res.status(400).json({
          success: false,
          message: 'You have already borrowed this thrift book'
        });
      }

      if (book.availableCopies <= 0) {
        return res.status(400).json({
          success: false,
          message: 'No copies available'
        });
      }

      book.availableCopies -= 1;
      book.borrowCount += 1;
      if (book.availableCopies === 0) {
        book.status = 'borrowed';
      }
      await book.save();

      const thrift = await Thrift.create({
        user: userId,
        book: bookId,
        action: 'borrowed',
        returnDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        status: 'active'
      });

      await thrift.populate('book', 'title author coverImage');
      await thrift.populate('user', 'name email');

      res.status(201).json({
        success: true,
        message: 'Thrift book borrowed successfully!',
        data: thrift
      });

    } else if (action === 'purchased') {
      if (book.availableCopies <= 0) {
        return res.status(400).json({
          success: false,
          message: 'No copies available'
        });
      }

      const existingPurchase = await Thrift.findOne({
        user: userId,
        book: bookId,
        action: 'purchased'
      });

      if (existingPurchase) {
        return res.status(400).json({
          success: false,
          message: 'You have already purchased this thrift book'
        });
      }

      book.availableCopies -= 1;
      if (book.availableCopies === 0) {
        book.status = 'borrowed';
      }
      await book.save();

      const thrift = await Thrift.create({
        user: userId,
        book: bookId,
        action: 'purchased',
        price: FIXED_THRIFT_PRICE,
        status: 'completed'
      });

      await thrift.populate('book', 'title author coverImage');
      await thrift.populate('user', 'name email');

      res.status(201).json({
        success: true,
        message: 'Thrift book purchased successfully!',
        data: thrift
      });
    } else {
      return res.status(400).json({
        success: false,
        message: 'Invalid action. Use "borrowed" or "purchased"'
      });
    }

  } catch (error) {
    console.error('Thrift error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to process thrift action'
    });
  }
};

// @desc    Get all thrift books for users
// @route   GET /api/thrift/books
// @access  Public
exports.getThriftBooks = async (req, res) => {
  try {
    const books = await Book.find({
      isApproved: true,
      isThrift: true,
      status: 'available'
    })
      .populate('uploadedBy', 'name email role')
      .sort('-createdAt');

    res.status(200).json({
      success: true,
      count: books.length,
      fixedPrice: FIXED_THRIFT_PRICE,
      data: books
    });
  } catch (error) {
    console.error('Error fetching thrift books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch thrift books'
    });
  }
};

// @desc    Get user's thrift transactions
// @route   GET /api/thrift/my-thrift
// @access  Private
exports.getMyThrift = async (req, res) => {
  try {
    const userId = req.user._id;
    const thrifts = await Thrift.find({ user: userId })
      .populate('book', 'title author coverImage category genre')
      .sort('-transactionDate');

    res.status(200).json({
      success: true,
      count: thrifts.length,
      data: thrifts
    });
  } catch (error) {
    console.error('Error fetching thrift:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch thrift transactions'
    });
  }
};

// @desc    Get all thrift transactions (admin)
// @route   GET /api/thrift/admin/all
// @access  Private/Admin
exports.getAllThriftAdmin = async (req, res) => {
  try {
    const records = await Thrift.find({})
      .populate('book', 'title author coverImage category genre')
      .populate('user', 'name email role')
      .sort('-transactionDate');

    res.status(200).json({
      success: true,
      count: records.length,
      data: records
    });
  } catch (error) {
    console.error('Error fetching all thrift records:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch thrift records'
    });
  }
};

// @desc    Return borrowed thrift book
// @route   PUT /api/thrift/:id/return
// @access  Private
exports.returnThriftBook = async (req, res) => {
  try {
    const thriftId = req.params.id;
    const userId = req.user._id;

    const thrift = await Thrift.findById(thriftId);
    if (!thrift) {
      return res.status(404).json({
        success: false,
        message: 'Thrift record not found'
      });
    }

    if (thrift.user.toString() !== userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized'
      });
    }

    if (thrift.action !== 'borrowed') {
      return res.status(400).json({
        success: false,
        message: 'This is not a borrowed book'
      });
    }

    if (thrift.status === 'returned') {
      return res.status(400).json({
        success: false,
        message: 'Book already returned'
      });
    }

    thrift.status = 'returned';
    await thrift.save();

    // Update book availability
    const book = await Book.findById(thrift.book);
    if (book) {
      book.availableCopies += 1;
      if (book.availableCopies > 0) {
        book.status = 'available';
      }
      await book.save();
    }

    res.status(200).json({
      success: true,
      message: 'Thrift book returned successfully',
      data: thrift
    });

  } catch (error) {
    console.error('Return thrift error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to return thrift book'
    });
  }
};
