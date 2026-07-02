require('dotenv').config();
const Book = require('../models/book');
const User = require('../models/user');
const connectDB = require('../config/db');

const titles = ['The Midnight Library', 'Lessons in Chemistry', 'Where the Crawdads Sing', 'Verity', 'It Ends with Us', 'The Silent Patient', 'Educated', 'Becoming', 'Atomic Habits', 'Thinking Fast', 'Sapiens', 'Steve Jobs', 'Algorithms', 'Clean Code', 'Design Patterns', 'Refactoring', 'Database Design', 'Security Basics', 'The Alchemist', 'Life of Pi', 'The Kite Runner', 'Pride and Prejudice', '1984', 'To Kill a Mockingbird', 'The Great Gatsby'];
const authors = ['Matt Haig', 'Bonnie Garmus', 'Delia Owens', 'Colleen Hoover', 'Alex Michaelides', 'Tara Westover', 'Michelle Obama', 'James Clear', 'Daniel Kahneman', 'Yuval Harari', 'Walter Isaacson', 'Cormen', 'Robert Martin', 'Gang of Four', 'Martin Fowler', 'Harper Lee', 'George Orwell', 'F. Scott Fitzgerald', 'Paulo Coelho', 'Yann Martel', 'Khaled Hosseini', 'Jane Austen', 'Stephen King', 'J.K. Rowling', 'Agatha Christie'];
const publishers = ['Penguin', 'Random House', 'HarperCollins', 'Oxford', 'Cambridge', 'Simon & Schuster', 'Hachette', 'Scholastic'];

function rand(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function isbn() { return '978' + Math.floor(Math.random() * 10000000000000).toString().padStart(13, '0'); }

async function run() {
  try {
    await connectDB();
    const admin = await User.findOne({ role: 'admin' });
    if (!admin) { console.log('❌ Admin not found'); process.exit(1); }
    
    console.log(`✓ Admin: ${admin.email}`);
    await Book.deleteMany({});
    console.log('✓ Cleared books');
    
    const books = [];
    
    for (let i = 1; i <= 450; i++) {
      books.push({
        title: `${rand(titles)} [BUY-${String(i).padStart(4, '0')}]`,
        author: rand(authors),
        isbn: isbn(),
        description: 'Buy this book from our store',
        publisher: rand(publishers),
        publishedYear: 2015 + Math.floor(Math.random() * 10),
        language: 'English',
        category: 'Fiction',
        genre: 'General',
        bookType: 'physical',
        totalCopies: 5,
        availableCopies: 4,
        shelfLocation: `B-${i}`,
        price: 300 + Math.floor(Math.random() * 500),
        isForSale: true,
        uploadedBy: admin._id
      });
    }
    
    for (let i = 1; i <= 200; i++) {
      books.push({
        title: `${rand(titles)} [BORROW-${String(i).padStart(3, '0')}]`,
        author: rand(authors),
        isbn: isbn(),
        description: 'Borrow this book for free',
        publisher: rand(publishers),
        publishedYear: 2015 + Math.floor(Math.random() * 10),
        language: 'English',
        category: 'Non-Fiction',
        genre: 'General',
        bookType: 'physical',
        totalCopies: 8,
        availableCopies: 6,
        shelfLocation: `Brw-${i}`,
        price: 0,
        isForSale: false,
        isThrift: false,
        uploadedBy: admin._id
      });
    }
    
    for (let i = 1; i <= 50; i++) {
      books.push({
        title: `${rand(titles)} [THRIFT-${String(i).padStart(2, '0')}]`,
        author: rand(authors),
        isbn: isbn(),
        description: 'Thrift shop book - second-hand',
        publisher: rand(publishers),
        publishedYear: 2010 + Math.floor(Math.random() * 12),
        language: 'English',
        category: 'Academic',
        genre: 'General',
        bookType: 'physical',
        totalCopies: 2,
        availableCopies: 1,
        shelfLocation: `Thrift-${i}`,
        price: 0,
        thriftPrice: 50 + Math.floor(Math.random() * 100),
        isForSale: false,
        isThrift: true,
        uploadedBy: admin._id
      });
    }
    
    console.log(`📚 Inserting ${books.length} books...`);
    await Book.insertMany(books);
    
    const buy = await Book.countDocuments({ isForSale: true });
    const borrow = await Book.countDocuments({ isForSale: false, isThrift: false });
    const thrift = await Book.countDocuments({ isThrift: true });
    
    console.log('\n✅ SUCCESS!\n');
    console.log('📊 BOOK STATS:');
    console.log(`   💰 BUY: ${buy} books`);
    console.log(`   📚 BORROW: ${borrow} books`);
    console.log(`   🛍️  THRIFT: ${thrift} books`);
    console.log(`   Total: ${buy + borrow + thrift}\n`);
    
    process.exit(0);
  } catch (err) {
    console.error('❌', err.message);
    process.exit(1);
  }
}

run();
