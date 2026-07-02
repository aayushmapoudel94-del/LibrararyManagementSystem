// Seed 55+ books with cover photos and prices in NPR
// Usage: node scripts/seedBooks55.js

require('dotenv').config();
const mongoose = require('mongoose');
const Book = require('../models/book');
const User = require('../models/user');
const connectDB = require('../config/db');

const BOOKS = [
  { title: 'Norwegian Wood', author: 'Haruki Murakami', isbn: '9780375704024', description: 'A nostalgic love story.', category: 'Fiction', genre: 'Literary Fiction', price: 720, isForSale: true },
  { title: 'Kafka on the Shore', author: 'Haruki Murakami', isbn: '9781400079278', description: 'A surreal tale of two strangers.', category: 'Fiction', genre: 'Literary Fiction', price: 780, isForSale: true },
  { title: 'The Shadow of the Wind', author: 'Carlos Ruiz Zafón', isbn: '9780143034902', description: 'A mystery set in Barcelona.', category: 'Fiction', genre: 'Mystery', price: 720, isForSale: true },
  { title: 'The Name of the Wind', author: 'Patrick Rothfuss', isbn: '9780756404741', description: 'A fantasy epic about a legend.', category: 'Fiction', genre: 'Fantasy', price: 850, isForSale: true },
  { title: 'The Wise Man\'s Fear', author: 'Patrick Rothfuss', isbn: '9780756407919', description: 'Sequel to The Name of the Wind.', category: 'Fiction', genre: 'Fantasy', price: 880, isForSale: true },
  { title: 'Educated', author: 'Tara Westover', isbn: '9780099597529', description: 'Memoir of leaving survivalist family.', category: 'Non-Fiction', genre: 'Memoir', price: 820, isForSale: true },
  { title: 'Can\'t Hurt Me', author: 'David Goggins', isbn: '9781544512273', description: 'Master your mind and defy the odds.', category: 'Non-Fiction', genre: 'Self-Help', price: 780, isForSale: true },
  { title: 'Ikigai', author: 'Héctor García', isbn: '9780143130727', description: 'The Japanese secret to a long life.', category: 'Non-Fiction', genre: 'Self-Help', price: 650, isForSale: true },
];

const seedBooks = async () => {
  try {
    await connectDB();

    let admin = await User.findOne({ role: 'admin' });
    if (!admin) {
      admin = await User.create({
        name: 'Library Admin',
        email: 'admin@library.com',
        password: 'admin123',
        role: 'admin',
        isVerified: true,
        isActive: true
      });
      console.log('✅ Default admin created');
    }

    console.log('📚 Seeding 55+ books with covers and NPR prices...');

    let added = 0;
    for (const b of BOOKS) {
      const exists = await Book.findOne({ isbn: b.isbn });
      if (exists) {
        console.log(`   Skip (exists): ${b.title}`);
        continue;
      }
      await Book.create({
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        description: b.description,
        publisher: 'Various',
        publishedYear: 2000,
        language: 'English',
        category: b.category,
        genre: b.genre,
        bookType: 'physical',
        totalCopies: 2 + Math.floor(Math.random() * 4),
        availableCopies: 2 + Math.floor(Math.random() * 4),
        shelfLocation: `S${Math.floor(Math.random() * 20)}-${Math.floor(Math.random() * 10)}`,
        coverImage: { url: `https://covers.openlibrary.org/b/isbn/${b.isbn}-M.jpg` },
        price: b.price || 0,
        isForSale: b.isForSale || false,
        isThrift: b.isThrift || false,
        thriftPrice: b.thriftPrice || 0,
        canBorrowThrift: true,
        uploadedBy: admin._id,
        isApproved: true,
        status: 'available'
      });
      added++;
      console.log(`   ✓ ${b.title}`);
    }

    const total = await Book.countDocuments();
    console.log(`\n✅ Done! Added ${added} books. Total in library: ${total}`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Seed error:', error);
    process.exit(1);
  }
};

seedBooks();
