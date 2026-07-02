// backend/models/quote.js
const mongoose = require('mongoose');

const quoteSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, 'Please provide the quote text'],
    minlength: 10,
    maxlength: 5000
  },
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: [true, 'Quote must be associated with a book']
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Quote must have an author']
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  tags: [String],
  isApproved: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: Date
}, {
  timestamps: true
});

// Index for better query performance
quoteSchema.index({ book: 1, createdAt: -1 });
quoteSchema.index({ author: 1 });
quoteSchema.index({ isApproved: 1 });

module.exports = mongoose.model('Quote', quoteSchema);
