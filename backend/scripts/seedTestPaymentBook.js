// Seed a single test book with cover image for borrowing & payment testing
// Usage: node scripts/seedTestPaymentBook.js

require('dotenv').config();
const mongoose = require('mongoose');
const Book = require('../models/book');
const User = require('../models/user');
const connectDB = require('../config/db');

const TEST_BOOK = {
  title: 'Test Payment & Borrow Book',
  author: 'Library System',
  isbn: '9780000002001',
  description: 'Test book used to verify borrowing flow and eSewa/Khalti payment integration.',
  publisher: 'Library Test Publisher',
  publishedYear: 2024,
  language: 'English',
  category: 'Fiction',
  genre: 'Testing',
  bookType: 'physical',
  totalCopies: 5,
  availableCopies: 5,
  shelfLocation: 'TEST-01',
  coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780000002001-M.jpg' },
  price: 500,
  isForSale: true,
  isThrift: false,
  thriftPrice: 0,
  canBorrowThrift: false
};

const seedTestBook = async () => {
  try {
    await connectDB();

    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      console.log('⚠️ No admin user found. Creating a default admin for seeding...');
      admin = await User.create({
        name: 'Library Admin',
        email: 'admin@library.com',
        password: 'admin123',
        role: 'admin',
        isVerified: true,
        isActive: true
      });
      console.log('✅ Default admin created (email: admin@library.com, password: admin123)');
    }

    const existing = await Book.findOne({ isbn: TEST_BOOK.isbn });
    if (existing) {
      console.log(`Test book already exists: "${existing.title}" (ISBN ${existing.isbn})`);
      const total = await Book.countDocuments();
      console.log(`Total books in library: ${total}`);
      process.exit(0);
      return;
    }

    await Book.create({
      ...TEST_BOOK,
      uploadedBy: admin._id,
      isApproved: true,
      status: 'available'
    });

    const total = await Book.countDocuments();
    console.log(`Test book created: "${TEST_BOOK.title}" (ISBN ${TEST_BOOK.isbn})`);
    console.log(`Total books in library: ${total}`);
    process.exit(0);
  } catch (error) {
    console.error('Seed test book error:', error);
    process.exit(1);
  }
};

seedTestBook();

