// Seed 10 books with cover photos for the library
// Usage: node scripts/seedBooks.js

require('dotenv').config();
const mongoose = require('mongoose');
const Book = require('../models/book');
const User = require('../models/user');
const connectDB = require('../config/db');

const BOOKS = [
  {
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    isbn: '9780061120084',
    description: 'A novel about racial injustice and moral growth in the American South.',
    publisher: 'Harper Perennial',
    publishedYear: 1960,
    language: 'English',
    category: 'Fiction',
    genre: 'Classic',
    bookType: 'physical',
    totalCopies: 3,
    availableCopies: 3,
    shelfLocation: 'A1-01',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780061120084-M.jpg' },
    price: 650,
    isForSale: true
  },
  {
    title: '1984',
    author: 'George Orwell',
    isbn: '9780451524935',
    description: 'A dystopian social science fiction novel about totalitarianism.',
    publisher: 'Signet Classic',
    publishedYear: 1949,
    language: 'English',
    category: 'Fiction',
    genre: 'Dystopian',
    bookType: 'physical',
    totalCopies: 2,
    availableCopies: 2,
    shelfLocation: 'A1-02',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780451524935-M.jpg' },
    price: 600,
    isForSale: true
  },
  {
    title: 'The Great Gatsby',
    author: 'F. Scott Fitzgerald',
    isbn: '9780743273565',
    description: 'A story of decadence and excess in the Jazz Age.',
    publisher: 'Scribner',
    publishedYear: 1925,
    language: 'English',
    category: 'Fiction',
    genre: 'Classic',
    bookType: 'physical',
    totalCopies: 4,
    availableCopies: 4,
    shelfLocation: 'A1-03',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780743273565-M.jpg' },
    price: 550,
    isForSale: true
  },
  {
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    isbn: '9780141439518',
    description: 'A romantic novel of manners set in Georgian England.',
    publisher: 'Penguin Classics',
    publishedYear: 1813,
    language: 'English',
    category: 'Fiction',
    genre: 'Romance',
    bookType: 'physical',
    totalCopies: 3,
    availableCopies: 3,
    shelfLocation: 'A2-01',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780141439518-M.jpg' },
    price: 500,
    isForSale: true
  },
  {
    title: 'The Catcher in the Rye',
    author: 'J.D. Salinger',
    isbn: '9780316769488',
    description: 'A novel about teenage alienation and loss of innocence.',
    publisher: 'Little, Brown and Company',
    publishedYear: 1951,
    language: 'English',
    category: 'Fiction',
    genre: 'Literary Fiction',
    bookType: 'physical',
    totalCopies: 2,
    availableCopies: 2,
    shelfLocation: 'A2-02',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780316769488-M.jpg' },
    price: 520,
    isForSale: true
  },
  {
    title: 'Harry Potter and the Philosopher\'s Stone',
    author: 'J.K. Rowling',
    isbn: '9780747532699',
    description: 'A young wizard discovers his magical heritage and begins his journey at Hogwarts.',
    publisher: 'Bloomsbury',
    publishedYear: 1997,
    language: 'English',
    category: 'Fiction',
    genre: 'Fantasy',
    bookType: 'physical',
    totalCopies: 5,
    availableCopies: 5,
    shelfLocation: 'B1-01',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780747532699-M.jpg' },
    price: 900,
    isForSale: true
  },
  {
    title: 'The Hobbit',
    author: 'J.R.R. Tolkien',
    isbn: '9780547928227',
    description: 'A fantasy novel about the adventures of hobbit Bilbo Baggins.',
    publisher: 'Houghton Mifflin Harcourt',
    publishedYear: 1937,
    language: 'English',
    category: 'Fiction',
    genre: 'Fantasy',
    bookType: 'physical',
    totalCopies: 3,
    availableCopies: 3,
    shelfLocation: 'B1-02',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780547928227-M.jpg' },
    price: 750,
    isForSale: true
  },
  {
    title: 'The Alchemist',
    author: 'Paulo Coelho',
    isbn: '9780062315007',
    description: 'A philosophical novel about following your dreams and finding your destiny.',
    publisher: 'HarperOne',
    publishedYear: 1988,
    language: 'English',
    category: 'Fiction',
    genre: 'Philosophical',
    bookType: 'physical',
    totalCopies: 4,
    availableCopies: 4,
    shelfLocation: 'B2-01',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780062315007-M.jpg' },
    price: 700,
    isForSale: true
  },
  {
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    isbn: '9780062316097',
    description: 'An exploration of how Homo sapiens came to dominate the world.',
    publisher: 'Harper',
    publishedYear: 2014,
    language: 'English',
    category: 'Non-Fiction',
    genre: 'History',
    bookType: 'physical',
    totalCopies: 2,
    availableCopies: 2,
    shelfLocation: 'C1-01',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780062316097-M.jpg' },
    price: 950,
    isForSale: true
  },
  {
    title: 'Atomic Habits',
    author: 'James Clear',
    isbn: '9780735211292',
    description: 'A guide to building good habits and breaking bad ones.',
    publisher: 'Avery',
    publishedYear: 2018,
    language: 'English',
    category: 'Non-Fiction',
    genre: 'Self-Help',
    bookType: 'physical',
    totalCopies: 3,
    availableCopies: 3,
    shelfLocation: 'C1-02',
    coverImage: { url: 'https://covers.openlibrary.org/b/isbn/9780735211292-M.jpg' },
    price: 800,
    isForSale: true
  }
];

const seedBooks = async () => {
  try {
    await connectDB();

    // Find first admin to set as uploadedBy (required by Book model)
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

    const existingCount = await Book.countDocuments();
    if (existingCount >= 10) {
      console.log(`📚 Database already has ${existingCount} books. Skipping seed to avoid duplicates.`);
      console.log('   To re-seed, delete existing books first or use a fresh database.');
      process.exit(0);
      return;
    }

    console.log('📚 Seeding 10 books with cover photos...');

    for (const book of BOOKS) {
      const exists = await Book.findOne({ isbn: book.isbn });
      if (exists) {
        console.log(`   Skip (exists): ${book.title}`);
        continue;
      }
      await Book.create({
        ...book,
        uploadedBy: admin._id,
        isApproved: true,
        status: 'available'
      });
      console.log(`   ✓ ${book.title}`);
    }

    const total = await Book.countDocuments();
    console.log(`\n✅ Done! Total books in library: ${total}`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  }
};

seedBooks();
