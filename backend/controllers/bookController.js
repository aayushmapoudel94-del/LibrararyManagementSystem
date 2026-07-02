// backend/controllers/bookController.js
const fs = require('fs').promises;
const Book = require('../models/book');
const Notification = require('../models/notification');
const Purchase = require('../models/purchase');
const Borrow = require('../models/borrow');
const Reservation = require('../models/reservation');
const axios = require('axios');
const { getSignedEbookUrl, uploadEbook, isConfigured } = require('../utils/cloudinary');
const FIXED_THRIFT_PRICE = 50;

// @desc    Upload a new book (Physical only - no file uploads)
// @route   POST /api/books
// @access  Private (Admin or Author)
exports.createBook = async (req, res) => {
  try {
    const {
      title,
      author,
      isbn,
      description,
      publisher,
      publishedYear,
      language,
      category,
      genre,
      bookType,
      totalCopies,
      shelfLocation,
      coverImageUrl,
      ebookContentUrl,
      ebookContentPublicId,
      ebookFileType,
      price,
      ebookPrice,
      physicalPrice,
      isForSale,
      isThrift,
      thriftPrice,
      canBorrowThrift,
      authorPaymentPerBook
    } = req.body;

    // Validate required fields
    if (!title || !author || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, author, and category'
      });
    }

    const isAdmin = req.user.role === 'admin';
    const allowThrift = isAdmin && !!isThrift;

    // Create book object
    const bookData = {
      title,
      author,
      isbn,
      description,
      publisher,
      publishedYear,
      language: language || 'English',
      category,
      genre: genre || 'General',
      bookType: bookType || 'physical',
      totalCopies: bookType === 'ebook' ? 999 : (totalCopies || 1),
      availableCopies: bookType === 'ebook' ? 999 : (totalCopies || 1),
      shelfLocation: bookType === 'ebook' ? undefined : shelfLocation,
      uploadedBy: req.user._id,
      isApproved: isAdmin ? true : false,
      status: 'available',
      price: price || 0,
      ...(ebookPrice !== undefined && ebookPrice !== '' ? { ebookPrice: Number(ebookPrice) || 0 } : {}),
      ...(physicalPrice !== undefined && physicalPrice !== '' ? { physicalPrice: Number(physicalPrice) || 0 } : {}),
      isForSale: isForSale || false,
      isThrift: allowThrift,
      thriftPrice: allowThrift ? FIXED_THRIFT_PRICE : 0,
      canBorrowThrift: allowThrift ? (canBorrowThrift !== undefined ? canBorrowThrift : true) : false,
      authorPaymentPerBook: authorPaymentPerBook !== undefined ? Math.max(0, Number(authorPaymentPerBook)) : 0
    };

    // Add cover image if provided
    if (coverImageUrl) {
      bookData.coverImage = {
        url: coverImageUrl
      };
    }

    // Add ebook content if provided
    if (bookType === 'ebook' || bookType === 'both') {
      if (ebookContentUrl || ebookContentPublicId) {
        bookData.ebookContent = {
          url: ebookContentUrl || null,
          publicId: ebookContentPublicId || undefined,
          fileType: ebookFileType || 'pdf'
        };
      }
    }

    const bt = bookData.bookType;
    if ((bt === 'both' || bt === 'ebook') && ebookPrice !== undefined && ebookPrice !== '') {
      bookData.ebookPrice = Math.max(0, Number(ebookPrice) || 0);
    }
    if ((bt === 'both' || bt === 'physical') && physicalPrice !== undefined && physicalPrice !== '') {
      bookData.physicalPrice = Math.max(0, Number(physicalPrice) || 0);
    }

    // Create book in database
    const book = await Book.create(bookData);

    // If author uploaded: notify admin
    if (req.user.role === 'author') {
      await Notification.create({
        type: 'author_added_book',
        title: 'Author added this book',
        message: `${req.user.name} added "${book.title}" by ${book.author}. Approve or reject so users can read.`,
        book: book._id,
        fromUser: req.user._id,
        link: `/admin/books/${book._id}`
      });
    }

    // Populate user details
    await book.populate('uploadedBy', 'name email role');

    res.status(201).json({
      success: true,
      message: req.user.role === 'admin'
        ? 'Book added successfully!'
        : 'Book submitted successfully! It will be published after admin approval.',
      data: book
    });

  } catch (error) {
    console.error('Book creation error:', error);
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'A book with this ISBN already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add book'
    });
  }
};

// @desc    Get all books (with filters)
// @route   GET /api/books
// @access  Public
exports.getAllBooks = async (req, res) => {
  try {
    const {
      category,
      genre,
      bookType,
      search,
      page = 1,
      limit = 20,
      sortBy = '-createdAt',
      status = 'available'
    } = req.query;

    const query = { isApproved: true };

    if (category) query.category = category;
    if (bookType) {
      if (bookType === 'physical') query.bookType = 'physical';
      else if (bookType === 'ebook') query.bookType = 'ebook';
      else if (bookType === 'both') query.bookType = 'both';
    }
    if (genre) {
      const g = genre.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      query.genre = { $regex: new RegExp(`^${g}$`, 'i') };
    }
    if (status !== 'all') query.status = status;

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;

    const books = await Book.find(query)
      .populate('uploadedBy', 'name email role')
      .sort(sortBy)
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Book.countDocuments(query);

    // Don't expose ebook PDF URLs in list – only hasEbook flag
    const data = books.map((b) => {
      const obj = b.toObject ? b.toObject() : { ...b };
      const hasEbook = !!(obj.ebookContent && (obj.ebookContent.url || obj.ebookContent.publicId));
      if (obj.ebookContent) {
        delete obj.ebookContent.url;
        obj.ebookContent = hasEbook ? { fileType: obj.ebookContent.fileType || 'pdf' } : undefined;
      }
      obj.hasEbook = hasEbook;
      return obj;
    });

    res.status(200).json({
      success: true,
      count: data.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data
    });

  } catch (error) {
    console.error('Error fetching books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch books'
    });
  }
};

// @desc    Get single book by ID
// @route   GET /api/books/:id
// @access  Public
exports.getBookById = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id)
      .populate('uploadedBy', 'name email role');

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const isAdmin = req.user && req.user.role === 'admin';
    if (!book.isApproved && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'This book is not yet approved. Only admins can view it.'
      });
    }

    book.views += 1;
    await book.save();

    // Never expose ebook PDF URL publicly
    const bookObj = book.toObject();
    const hasEbook = !!(bookObj.ebookContent && (bookObj.ebookContent.url || bookObj.ebookContent.publicId));
    if (bookObj.ebookContent) {
      delete bookObj.ebookContent.url;
      bookObj.ebookContent = hasEbook ? { fileType: bookObj.ebookContent.fileType } : undefined;
    }
    bookObj.hasEbook = hasEbook;

    res.status(200).json({
      success: true,
      data: bookObj
    });

  } catch (error) {
    console.error('Error fetching book:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch book'
    });
  }
};

// @desc    Get e-book reading access (PDF URL) – only if user has purchased or has active ebook borrow
// @route   GET /api/books/:id/ebook-access
// @access  Private
exports.getEbookAccess = async (req, res) => {
  try {
    const userId = req.user._id;
    const bookId = req.params.id;

    const book = await Book.findById(bookId).select('title author ebookContent bookType isApproved');
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    const isAdmin = req.user.role === 'admin';
    if (!book.isApproved && !isAdmin) {
      return res.status(403).json({
        success: false,
        hasAccess: false,
        message: 'This book is not approved yet. Only approved books can be read.'
      });
    }

    const hasEbookContent = book.ebookContent && (book.ebookContent.url || book.ebookContent.publicId);
    if (!hasEbookContent) {
      return res.status(400).json({
        success: false,
        hasAccess: false,
        message: 'This book does not have an e-book version'
      });
    }

    // RESTRICTION: Only allow e-book access if user specifically purchased or borrowed the e-book
    // Do NOT allow access from physical book purchases/borrows
    const [ebookPurchase, ebookBorrow] = await Promise.all([
      Purchase.findOne({
        user: userId,
        book: bookId,
        status: 'completed',
        purchaseFormat: 'ebook'  // STRICT: only ebook purchases, not physical
      }),
      Borrow.findOne({ user: userId, book: bookId, status: 'borrowed', bookType: 'ebook' })
    ]);

    const hasAccess = !!(ebookPurchase || ebookBorrow);
    if (!hasAccess) {
      return res.status(200).json({
        success: true,
        hasAccess: false,
        message: 'Purchase or borrow the e-book to read. Pay to get access.'
      });
    }

    // ✅ FIXED: Use public URL directly — no signed/expiring URL needed
    let ebookUrl = null;
    if (book.ebookContent.publicId) {
      ebookUrl = getSignedEbookUrl(book.ebookContent.publicId); // ✅ removed 3600 expiry arg
    }
    if (!ebookUrl && book.ebookContent.url) {
      ebookUrl = book.ebookContent.url;
      if (!ebookUrl.startsWith('http')) {
        const base = (process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');
        ebookUrl = ebookUrl.startsWith('/') ? `${base}${ebookUrl}` : `${base}/${ebookUrl}`;
      }
    }

    res.status(200).json({
      success: true,
      hasAccess: true,
      title: book.title,
      author: book.author,
      ebookContent: {
        url: ebookUrl,
        fileType: book.ebookContent.fileType || 'pdf'
      }
    });

  } catch (error) {
    console.error('Error getting ebook access:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to get e-book access'
    });
  }
};

// @desc    Upload e-book PDF file – to Cloudinary (if configured) or local uploads
// @route   POST /api/books/upload-ebook
// @access  Private (Admin or Author)
exports.uploadEbookFile = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No PDF file uploaded. Please select a PDF file.'
      });
    }

    const filePath = req.file.path;

    // If Cloudinary is configured, upload there
    if (isConfigured()) {
      try {
        const buffer = await fs.readFile(filePath);
        const { url, publicId } = await uploadEbook(buffer, 'ebooks', req.file.originalname || req.file.filename);
        res.status(200).json({
          success: true,
          message: 'E-book uploaded to Cloudinary successfully.',
          url,       // ✅ This is now a public URL — opens directly in browser
          publicId
        });
        return;
      } catch (cloudErr) {
        console.error('Cloudinary upload failed, falling back to local:', cloudErr);
      }
    }

    // Local upload fallback
    const base = (process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');
    const relativePath = `/uploads/ebooks/${req.file.filename}`;
    const url = `${base}${relativePath}`;
    res.status(200).json({
      success: true,
      message: 'E-book file uploaded locally.',
      url,
      relativePath
    });

  } catch (error) {
    console.error('E-book upload error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to upload e-book file'
    });
  }
};

// @desc    Update book
// @route   PUT /api/books/:id
// @access  Private (Admin OR Author (own book))
exports.updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const role = (req.user?.role || '').toLowerCase();
    const isAdmin = role === 'admin';
    const isAuthor = role === 'author';
    const ownerId = book.uploadedBy ? String(book.uploadedBy) : null;
    const userId = req.user?._id ? String(req.user._id) : null;
    if (!isAdmin && !(isAuthor && ownerId && userId && ownerId === userId)) {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to edit this book.'
      });
    }

    const updatedBook = await Book.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    ).populate('uploadedBy', 'name email role');

    if (updatedBook && updatedBook.isApproved && req.body.isApproved === true) {
      await Notification.updateMany(
        { book: updatedBook._id, type: { $in: ['book_submitted', 'author_added_book'] } },
        { $addToSet: { readBy: req.user._id } }
      );
    }

    res.status(200).json({
      success: true,
      message: 'Book updated successfully',
      data: updatedBook
    });

  } catch (error) {
    console.error('Error updating book:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to update book'
    });
  }
};

// @desc    Delete book
// @route   DELETE /api/books/:id
// @access  Private (Admin only)
exports.deleteBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    await book.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Book deleted successfully'
    });

  } catch (error) {
    console.error('Error deleting book:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete book'
    });
  }
};

// @desc    Get all books for admin (including pending)
// @route   GET /api/books/admin/all
// @access  Private (Admin only)
exports.getAllBooksAdmin = async (req, res) => {
  try {
    const {
      category,
      search,
      page = 1,
      limit = 20,
      sortBy = '-createdAt',
      isApproved
    } = req.query;

    const query = {};

    if (category) query.category = category;
    if (isApproved !== undefined) query.isApproved = isApproved === 'true';

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;

    const books = await Book.find(query)
      .populate('uploadedBy', 'name email role')
      .sort(sortBy)
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Book.countDocuments(query);

    // Fetch active borrows for these books to show who has them
    const bookIds = books.map(b => b._id);
    const activeBorrows = await Borrow.find({
      book: { $in: bookIds },
      status: 'borrowed'
    }).populate('user', 'name email');

    const booksWithBorrows = books.map(book => {
      const bObj = book.toObject();
      bObj.currentBorrows = activeBorrows.filter(
        borrow => borrow.book.toString() === book._id.toString()
      );
      return bObj;
    });

    const [
      totalBooks,
      availableBooks,
      borrowedBooks,
      pendingApproval,
      activeBorrowRecords,
      completedPurchases,
      physicalWaitlist
    ] = await Promise.all([
      Book.countDocuments(),
      Book.countDocuments({ status: 'available', isApproved: true }),
      Book.countDocuments({ status: 'borrowed' }),
      Book.countDocuments({ isApproved: false }),
      Borrow.countDocuments({ status: 'borrowed' }),
      Purchase.countDocuments({ status: 'completed' }),
      Reservation.countDocuments({ status: 'pending' })
    ]);

    const stats = {
      total: totalBooks,
      available: availableBooks,
      borrowed: borrowedBooks,
      pending: pendingApproval,
      activeBorrows: activeBorrowRecords,
      completedPurchases,
      physicalWaitlist
    };

    res.status(200).json({
      success: true,
      count: books.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      stats,
      data: booksWithBorrows
    });

  } catch (error) {
    console.error('Error fetching books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch books'
    });
  }
};

// @desc    Get current author's books (including pending)
// @route   GET /api/books/author/my-books
// @access  Private (Author only)
exports.getMyBooksAsAuthor = async (req, res) => {
  try {
    const books = await Book.find({ uploadedBy: req.user._id })
      .populate('uploadedBy', 'name email role')
      .sort('-createdAt');

    res.status(200).json({
      success: true,
      count: books.length,
      data: books
    });
  } catch (error) {
    console.error('Error fetching author books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch your books'
    });
  }
};

// @desc    Get all distinct genres
// @route   GET /api/books/genres
// @access  Public
exports.getGenres = async (req, res) => {
  try {
    const genres = await Book.distinct('genre', { isApproved: true, status: 'available' });
    const sorted = [...genres].filter(Boolean).sort((a, b) => a.localeCompare(b));
    res.status(200).json({ success: true, data: sorted });
  } catch (error) {
    console.error('Error fetching genres:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to fetch genres' });
  }
};

// @desc    Get book statistics
// @route   GET /api/books/stats
// @access  Private (Admin only)
exports.getBookStats = async (req, res) => {
  try {
    const totalBooks = await Book.countDocuments();
    const availableBooks = await Book.countDocuments({ status: 'available', isApproved: true });
    const borrowedBooks = await Book.countDocuments({ status: 'borrowed' });
    const totalCopies = await Book.aggregate([
      { $group: { _id: null, total: { $sum: '$totalCopies' } } }
    ]);

    const categoryStats = await Book.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const [activeBorrows, completedPurchases, physicalWaitlist] = await Promise.all([
      Borrow.countDocuments({ status: 'borrowed' }),
      Purchase.countDocuments({ status: 'completed' }),
      Reservation.countDocuments({ status: 'pending' })
    ]);

    res.status(200).json({
      success: true,
      data: {
        totalBooks,
        availableBooks,
        borrowedBooks,
        totalCopies: totalCopies[0]?.total || 0,
        categoryStats,
        activeBorrows,
        completedPurchases,
        physicalWaitlist
      }
    });

  } catch (error) {
    console.error('Error fetching stats:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch statistics'
    });
  }
};

// @desc    Search external e-books from Google Books API
// @route   GET /api/books/external/google
// @access  Public
exports.searchGoogleEbooks = async (req, res) => {
  try {
    const { q, startIndex = 0, maxResults = 20 } = req.query;

    if (!q) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter "q" is required'
      });
    }

    const apiKey = process.env.GOOGLE_BOOKS_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        success: false,
        message: 'Google Books API key is not configured on the server'
      });
    }

    const url = 'https://www.googleapis.com/books/v1/volumes';

    const response = await axios.get(url, {
      params: { q, key: apiKey, startIndex, maxResults }
    });

    return res.status(200).json({
      success: true,
      data: response.data
    });

  } catch (error) {
    console.error('Error fetching Google Books data:', error.response?.data || error.message);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch data from Google Books API',
      error: process.env.NODE_ENV === 'development' ? (error.response?.data || error.message) : undefined
    });
  }
};