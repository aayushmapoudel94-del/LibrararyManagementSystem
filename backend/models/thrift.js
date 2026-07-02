// backend/models/thrift.js
const mongoose = require('mongoose');

const thriftSchema = new mongoose.Schema({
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
  action: {
    type: String,
    enum: ['borrowed', 'purchased'],
    required: true
  },
  transactionDate: {
    type: Date,
    default: Date.now
  },
  returnDate: {
    type: Date // Only for borrowed thrift books
  },
  price: {
    type: Number,
    min: 0
  },
  status: {
    type: String,
    enum: ['active', 'returned', 'completed'],
    default: 'active'
  }
}, {
  timestamps: true
});

thriftSchema.index({ user: 1 });
thriftSchema.index({ book: 1 });

module.exports = mongoose.model('Thrift', thriftSchema);
