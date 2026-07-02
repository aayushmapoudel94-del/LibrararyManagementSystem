// backend/controllers/quoteController.js
const Quote = require('../models/quote');
const Book = require('../models/book');

// @desc    Create a new quote
// @route   POST /api/quotes
// @access  Private (Authors only)
exports.createQuote = async (req, res) => {
  try {
    if (req.user.role !== 'author' && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Only authors can add quotes'
      });
    }

    const { text, bookId, tags } = req.body;

    if (!text || !bookId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide quote text and book'
      });
    }

    // Verify book exists
    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const quote = await Quote.create({
      text,
      book: bookId,
      author: req.user._id,
      tags: tags || [],
      isApproved: req.user.role === 'admin'
    });

    await quote.populate('book author', 'title coverImage name profileImage');

    res.status(201).json({
      success: true,
      message: 'Quote created successfully',
      data: quote
    });
  } catch (error) {
    console.error('Error creating quote:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create quote'
    });
  }
};

// @desc    Get all approved quotes
// @route   GET /api/quotes
// @access  Public
exports.getAllQuotes = async (req, res) => {
  try {
    const { bookId, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    let query = { isApproved: true };
    if (bookId) {
      query.book = bookId;
    }

    const quotes = await Quote.find(query)
      .populate('book', 'title coverImage author')
      .populate('author', 'name profileImage')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Quote.countDocuments(query);

    res.status(200).json({
      success: true,
      count: quotes.length,
      total,
      pages: Math.ceil(total / limit),
      data: quotes
    });
  } catch (error) {
    console.error('Error fetching quotes:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch quotes'
    });
  }
};

// @desc    Get quotes by book
// @route   GET /api/quotes/book/:bookId
// @access  Public
exports.getQuotesByBook = async (req, res) => {
  try {
    const { bookId } = req.params;
    const quotes = await Quote.find({ book: bookId, isApproved: true })
      .populate('author', 'name profileImage')
      .sort('-createdAt')
      .limit(5);

    res.status(200).json({
      success: true,
      count: quotes.length,
      data: quotes
    });
  } catch (error) {
    console.error('Error fetching quotes:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch quotes'
    });
  }
};

// @desc    Like a quote
// @route   POST /api/quotes/:quoteId/like
// @access  Private
exports.likeQuote = async (req, res) => {
  try {
    const { quoteId } = req.params;
    const quote = await Quote.findById(quoteId);

    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    const userLiked = quote.likes.includes(req.user._id);

    if (userLiked) {
      quote.likes = quote.likes.filter(id => !id.equals(req.user._id));
    } else {
      quote.likes.push(req.user._id);
    }

    await quote.save();

    res.status(200).json({
      success: true,
      message: userLiked ? 'Quote unliked' : 'Quote liked',
      data: quote
    });
  } catch (error) {
    console.error('Error liking quote:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to like quote'
    });
  }
};

// @desc    Delete a quote
// @route   DELETE /api/quotes/:quoteId
// @access  Private (Author or Admin)
exports.deleteQuote = async (req, res) => {
  try {
    const { quoteId } = req.params;
    const quote = await Quote.findById(quoteId);

    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }

    // Check if user is author or admin
    if (!quote.author.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this quote'
      });
    }

    await Quote.findByIdAndDelete(quoteId);

    res.status(200).json({
      success: true,
      message: 'Quote deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting quote:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete quote'
    });
  }
};
