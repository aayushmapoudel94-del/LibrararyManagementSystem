// backend/models/purchase.js
const mongoose = require('mongoose');

const purchaseSchema = new mongoose.Schema({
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
  purchaseDate: {
    type: Date,
    default: Date.now
  },
  price: {
    type: Number,
    required: true,
    min: 0
  },
  paymentMethod: {
    type: String,
    enum: ['cash', 'card', 'online', 'esewa', 'khalti'],
    default: 'online'
  },
  paymentGateway: {
    type: String,
    enum: ['esewa', 'khalti'],
    required: false
  },
  transactionId: { type: String, default: null },
  pidx: { type: String, default: null },
  status: {
    type: String,
    enum: ['pending', 'completed', 'cancelled'],
    default: 'completed'
  },
  // When purpose is 'borrow': pay borrow fee via eSewa, then create Borrow on success
  purpose: {
    type: String,
    enum: ['purchase', 'borrow'],
    default: 'purchase'
  },
  // Purchase: what the user bought — physical copy vs e-book (for bookType "both"). Borrow uses borrowBookType.
  purchaseFormat: { type: String, enum: ['physical', 'ebook'], required: false },
  // Only set for purpose "borrow"; omit for purchases (null breaks enum validation)
  borrowBookType: { type: String, enum: ['physical', 'ebook'], required: false },
  borrowerName: { type: String, default: null },
  borrowerEmail: { type: String, default: null },
  borrowerPhone: { type: String, default: null },
  borrowerAddress: { type: String, default: null },
  borrowerNotes: { type: String, default: null },
  isCartPayment: { type: Boolean, default: false }
}, {
  timestamps: true
});

purchaseSchema.index({ user: 1 });
purchaseSchema.index({ book: 1 });
purchaseSchema.index({ transactionId: 1 });

module.exports = mongoose.model('Purchase', purchaseSchema);
