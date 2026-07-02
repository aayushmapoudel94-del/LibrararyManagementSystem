// backend/models/forumPost.js
const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  text: {
    type: String,
    required: [true, 'Comment text is required'],
    maxlength: 3000
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const forumPostSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Post title is required'],
    minlength: 5,
    maxlength: 300,
    trim: true
  },
  body: {
    type: String,
    required: [true, 'Post body is required'],
    maxlength: 10000
  },
  author: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Optional: user can attach a book recommendation
  recommendedBook: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    default: null
  },
  // Flair / category tag
  flair: {
    type: String,
    enum: ['Discussion', 'Recommendation', 'Review', 'Question', 'News', 'Other'],
    default: 'Discussion'
  },
  likes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  dislikes: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  comments: [commentSchema],
  views: {
    type: Number,
    default: 0
  },
  isPinned: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
forumPostSchema.index({ createdAt: -1 });
forumPostSchema.index({ author: 1 });
forumPostSchema.index({ flair: 1, createdAt: -1 });
forumPostSchema.index({ isPinned: -1, createdAt: -1 });

module.exports = mongoose.model('ForumPost', forumPostSchema);
