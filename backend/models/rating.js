// backend/models/rating.js
const mongoose = require('mongoose');

const ratingSchema = new mongoose.Schema({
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
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5
  },
  comment: {
    type: String,
    trim: true,
    maxlength: 500
  }
}, {
  timestamps: true
});

// One rating per user per book
ratingSchema.index({ user: 1, book: 1 }, { unique: true });
ratingSchema.index({ book: 1 });

module.exports = mongoose.model('Rating', ratingSchema);
