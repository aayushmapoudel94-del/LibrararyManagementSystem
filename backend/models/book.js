// backend/models/Book.js
const mongoose = require('mongoose');

const bookSchema = new mongoose.Schema({
  // Basic Book Information
  title: {
    type: String,
    required: [true, 'Book title is required'],
    trim: true
  },
  author: {
    type: String,
    required: [true, 'Author name is required'],
    trim: true
  },
  isbn: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  description: {
    type: String,
    trim: true
  },
  publisher: {
    type: String,
    trim: true
  },
  publishedYear: {
    type: Number,
    min: 1000,
    max: new Date().getFullYear() + 1
  },
  language: {
    type: String,
    default: 'English'
  },
  category: {
    type: String,
    required: true,
    enum: ['Fiction', 'Non-Fiction', 'Academic', 'Reference', 'Magazine', 'Other']
  },
  genre: {
    type: String,
    trim: true,
    default: 'General'
  },
  
  // Book Type
  bookType: {
    type: String,
    required: true,
    enum: ['physical', 'ebook', 'both'],
    default: 'physical'
  },
  
  // Cover Image
  coverImage: {
    url: {
      type: String,
      default: '/default-book-cover.jpg'
    },
    publicId: String
  },
  
  // Ebook Details
  ebookContent: {
    url: {
      type: String,
      trim: true
    },
    publicId: { type: String }, // Cloudinary public_id for signed URLs (read only in app)
    fileType: {
      type: String,
      enum: ['pdf', 'epub', 'txt', 'docx']
    }
  },
  
  // Physical Book Details
  totalCopies: {
    type: Number,
    default: 1,
    min: 0
  },
  availableCopies: {
    type: Number,
    default: 1,
    min: 0
  },
  shelfLocation: {
    type: String,
    trim: true
  },
  
  // Pricing and Purchase
  price: {
    type: Number,
    default: 0,
    min: 0
  },
  /** When bookType is "both", optional separate NPR prices; if unset, `price` is used for that format. */
  ebookPrice: { type: Number, min: 0 },
  physicalPrice: { type: Number, min: 0 },
  isForSale: {
    type: Boolean,
    default: false
  },
  // Author payment per book (fixed rupees amount) – set when author adds book
  authorPaymentPerBook: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Donation
  isDonated: {
    type: Boolean,
    default: false
  },
  donatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Thrift
  isThrift: {
    type: Boolean,
    default: false
  },
  thriftPrice: {
    type: Number,
    default: 0,
    min: 0
  },
  canBorrowThrift: {
    type: Boolean,
    default: true
  },
  
  // User Management
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Status
  status: {
    type: String,
    enum: ['available', 'borrowed', 'reserved', 'maintenance', 'removed'],
    default: 'available'
  },
  isApproved: {
    type: Boolean,
    default: false
  },
  views: {
    type: Number,
    default: 0
  },
  borrowCount: {
    type: Number,
    default: 0
  },
  // Rating (computed from Rating model)
  averageRating: {
    type: Number,
    default: 0,
    min: 0,
    max: 5
  },
  ratingCount: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes for faster queries
bookSchema.index({ title: 'text', author: 'text', description: 'text' });
bookSchema.index({ category: 1, status: 1 });

// Virtual for checking if book is borrowable
bookSchema.virtual('isBorrowable').get(function() {
  return this.availableCopies > 0 && this.status === 'available' && this.isApproved;
});

// Method to update availability after borrowing
bookSchema.methods.borrowBook = function() {
  if (this.availableCopies > 0) {
    this.availableCopies -= 1;
    this.borrowCount += 1;
    if (this.availableCopies === 0) {
      this.status = 'borrowed';
    }
    return this.save();
  }
  throw new Error('No copies available');
};

// Method to return book
bookSchema.methods.returnBook = function() {
  this.availableCopies += 1;
  if (this.availableCopies > 0) {
    this.status = 'available';
  }
  return this.save();
};

module.exports = mongoose.model('Book', bookSchema);