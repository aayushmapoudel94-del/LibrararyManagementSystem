// Add default cover to all books that lack one, and add same-as-physical e-book to many books
// Usage: node scripts/updateBooksCoversAndEbooks.js

require('dotenv').config();
const connectDB = require('../config/db');
const Book = require('../models/book');

const DEFAULT_COVER_URL = 'https://placehold.co/200x300/e8e0d5/5c5346?text=Book';
const openLibraryCoverUrl = (isbn) => `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
const isValidIsbn = (isbn) => {
  const n = String(isbn).replace(/[- ]/g, '');
  return n && /^978\d{10}$/.test(n) && !/^9780000001\d{3}$/.test(n); // exclude seed placeholder ISBNs
};

// Sample public-domain PDF (Pride and Prejudice) – same “e-book” available to read for demo
const SAMPLE_EBOOK_URL = 'https://www.gutenberg.org/files/1342/1342-pdf.pdf';

const seedBooksForEbook = [
  'To Kill a Mockingbird', '1984', 'The Great Gatsby', 'Pride and Prejudice',
  'The Catcher in the Rye', 'Harry Potter and the Philosopher\'s Stone', 'The Hobbit',
  'The Alchemist', 'Sapiens: A Brief History of Humankind', 'Atomic Habits',
  'The Da Vinci Code', 'Gone Girl', 'The Midnight Library', 'Dune',
  'The Lord of the Rings', 'The Kite Runner', 'The Book Thief', 'Educated',
  'The Silent Patient', 'Pachinko'
];

const run = async () => {
  try {
    await connectDB();

    // 1) Add cover to ALL physical books (and any book missing a cover). Use Open Library by ISBN when possible.
    const all = await Book.find({});
    let coverUpdates = 0;
    for (const book of all) {
      const rawIsbn = book.isbn ? String(book.isbn).trim().replace(/[- ]/g, '') : '';
      const isFakeIsbn = /^9780000001\d{3}$/.test(rawIsbn);
      const openLibraryButFake = book.coverImage?.url?.includes('openlibrary.org') && isFakeIsbn;
      const hasRealCover = book.coverImage?.url && !book.coverImage.url.includes('placehold.co') && !openLibraryButFake;
      if (hasRealCover) continue;

      const isPhysical = book.bookType === 'physical' || book.bookType === 'both';
      const useOpenLibrary = isPhysical && isValidIsbn(rawIsbn ? book.isbn : '');

      const url = useOpenLibrary ? openLibraryCoverUrl(book.isbn) : DEFAULT_COVER_URL;
      await Book.findByIdAndUpdate(book._id, { $set: { coverImage: { url } } });
      coverUpdates++;
      console.log(`   ${useOpenLibrary ? 'Open Library' : 'Default'} cover: ${book.title}`);
    }
    console.log(`\n📷 Cover set for ${coverUpdates} books (all physical books have a cover now).`);

    // 2) Add e-book (same as physical) so they appear in E-books and can be read
    let ebookUpdates = 0;
    for (const title of seedBooksForEbook) {
      const book = await Book.findOne({ title, isApproved: true });
      if (!book) continue;
      if (book.ebookContent?.url) {
        console.log(`   Skip (has ebook): ${book.title}`);
        continue;
      }
      await Book.findByIdAndUpdate(book._id, {
        $set: {
          bookType: 'both',
          'ebookContent.url': SAMPLE_EBOOK_URL,
          'ebookContent.fileType': 'pdf'
        }
      });
      ebookUpdates++;
      console.log(`   ✓ E-book added: ${book.title}`);
    }
    console.log(`\n Same-as-physical e-book added to ${ebookUpdates} books. They now appear in E-books and can be read after purchase/borrow.`);

    console.log('\nDone.');
    process.exit(0);
  } catch (err) {
    console.error(' Error:', err);
    process.exit(1);
  }
};

run();
