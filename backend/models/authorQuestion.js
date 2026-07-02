// backend/models/authorQuestion.js
const mongoose = require('mongoose');

const answerSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, 'Please provide an answer'],
    minlength: 10,
    maxlength: 5000
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const authorQuestionSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Please provide a question title'],
    minlength: 10,
    maxlength: 500
  },
  message: {
    type: String,
    required: [true, 'Please provide your message'],
    minlength: 10,
    maxlength: 5000
  },
  targetAuthor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Please select an author to ask']
  },
  asker: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book'
  },
  answers: [answerSchema],
  isRead: {
    type: Boolean,
    default: false
  },
  isResolved: {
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
authorQuestionSchema.index({ targetAuthor: 1, createdAt: -1 });
authorQuestionSchema.index({ asker: 1 });
authorQuestionSchema.index({ isResolved: 1 });

module.exports = mongoose.model('AuthorQuestion', authorQuestionSchema);
