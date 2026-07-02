// backend/models/borrow.js
const mongoose = require('mongoose');

const borrowSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  borrowDate: {
    type: Date,
    default: Date.now
  },
  returnDate: {
    type: Date
  },
  dueDate: {
    type: Date,
    default: () => new Date(Date.now() + 14 * 24 * 60 * 60 * 1000) // 14 days
  },
  status: {
    type: String,
    enum: ['borrowed', 'returned', 'overdue'],
    default: 'borrowed'
  },
  bookType: {
    type: String,
    enum: ['physical', 'ebook'],
    required: true
  },
  // Borrow form details (required before borrowing)
  borrowerName: { type: String, required: true },
  borrowerEmail: { type: String, required: true },
  borrowerPhone: { type: String, required: true },
  borrowerAddress: { type: String, required: true },
  borrowerNotes: { type: String }
}, {
  timestamps: true
});

borrowSchema.index({ user: 1, book: 1 });
borrowSchema.index({ status: 1 });

module.exports = mongoose.model('Borrow', borrowSchema);
