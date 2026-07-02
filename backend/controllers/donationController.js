// backend/controllers/donationController.js
const Donation = require('../models/donation');
const Book = require('../models/book');
const Notification = require('../models/notification');

// @desc    Donate a book
// @route   POST /api/donate
// @access  Private
exports.donateBook = async (req, res) => {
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
      coverImageUrl,
      notes
    } = req.body;
    const userId = req.user._id;

    // Validate required fields
    if (!title || !author || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, author, and category'
      });
    }

    // Create book as donation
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
      bookType: 'physical',
      totalCopies: 1,
      availableCopies: 1,
      uploadedBy: userId,
      isApproved: false, // Needs admin approval
      status: 'available',
      isDonated: true,
      donatedBy: userId,
      price: 0, // Donated books are free
      isForSale: false
    };

    if (coverImageUrl) {
      bookData.coverImage = { url: coverImageUrl };
    }

    const book = await Book.create(bookData);

    // Create donation record
    const donation = await Donation.create({
      user: userId,
      book: book._id,
      notes,
      status: 'pending'
    });

    await donation.populate('book', 'title author coverImage');
    await donation.populate('user', 'name email');

    res.status(201).json({
      success: true,
      message: 'Book donation submitted! It will be reviewed by admin.',
      data: donation
    });

  } catch (error) {
    console.error('Donation error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to donate book'
    });
  }
};

// @desc    Get user's donations
// @route   GET /api/donate/my-donations
// @access  Private
exports.getMyDonations = async (req, res) => {
  try {
    const userId = req.user._id;
    const donations = await Donation.find({ user: userId })
      .populate('book', 'title author coverImage category genre isApproved')
      .sort('-donationDate');

    res.status(200).json({
      success: true,
      count: donations.length,
      data: donations
    });
  } catch (error) {
    console.error('Error fetching donations:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch donations'
    });
  }
};

// @desc    Get all donations (Admin only)
// @route   GET /api/donate/all
// @access  Private (Admin)
exports.getAllDonations = async (req, res) => {
  try {
    const donations = await Donation.find()
      .populate('book', 'title author coverImage category genre isApproved')
      .populate('user', 'name email')
      .sort('-donationDate');

    res.status(200).json({
      success: true,
      count: donations.length,
      data: donations
    });
  } catch (error) {
    console.error('Error fetching donations:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch donations'
    });
  }
};

// @desc    Approve donation (Admin only) – publishes donated book for users
// @route   PUT /api/donate/:id/approve
// @access  Private (Admin)
exports.approveDonation = async (req, res) => {
  try {
    const donationId = req.params.id;
    const donation = await Donation.findById(donationId).populate('book');

    if (!donation) {
      return res.status(404).json({
        success: false,
        message: 'Donation not found'
      });
    }

    donation.status = 'approved';
    await donation.save();

    // Approve & publish the donated book so it appears in user donation books
    if (donation.book) {
      donation.book.isApproved = true;
      donation.book.status = 'available';
      await donation.book.save();
    }

    // Notify donor
    await Notification.create({
      type: 'donation_accepted',
      title: 'Donation approved!',
      message: `Your donation "${donation.book.title}" has been approved and added to the library.`,
      book: donation.book._id,
      recipient: donation.user,
      link: '/my-library'
    });

    res.status(200).json({
      success: true,
      message: 'Donation approved successfully',
      data: donation
    });

  } catch (error) {
    console.error('Error approving donation:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to approve donation'
    });
  }
};

// @desc    Get all approved donated books (visible to users)
// @route   GET /api/donate/approved-books
// @access  Public
exports.getApprovedDonatedBooks = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      search
    } = req.query;

    const query = {
      isDonated: true,
      isApproved: true,
      status: 'available'
    };

    if (search) {
      query.$or = [
        { title: { $regex: search, $options: 'i' } },
        { author: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;

    const books = await Book.find(query)
      .populate('uploadedBy', 'name email')
      .sort('-createdAt')
      .limit(parseInt(limit))
      .skip(skip);

    const total = await Book.countDocuments(query);

    res.status(200).json({
      success: true,
      count: books.length,
      total,
      page: parseInt(page),
      pages: Math.ceil(total / limit),
      data: books
    });
  } catch (error) {
    console.error('Error fetching approved donated books:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch approved donated books'
    });
  }
};
