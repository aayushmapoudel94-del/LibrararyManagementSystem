// backend/models/notification.js
const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['book_submitted', 'author_added_book', 'donation_submitted', 'book_borrowed', 'borrow_confirmed', 'book_returned', 'book_reviewed', 'donation_accepted', 'donation_rejected', 'borrow_due_soon', 'author_approved', 'author_rejected', 'forum_post_created', 'reservation_available'],
    required: true
  },
  title: {
    type: String,
    required: true
  },
  message: {
    type: String,
    required: true
  },
  // For book submitted / author added: link to the book (admin can approve or reject)
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book'
  },
  // Who triggered (e.g. author who uploaded)
  fromUser: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // Recipient: null = admin notification; set = user-specific notification
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // Optional link (e.g. /my-library, /books/123)
  link: String,
  // Admin only sees these; no specific recipient = all admins
  readBy: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

notificationSchema.index({ createdAt: -1 });
notificationSchema.index({ readBy: 1 });
notificationSchema.index({ recipient: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
