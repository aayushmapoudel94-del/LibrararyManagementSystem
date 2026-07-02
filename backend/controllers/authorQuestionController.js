// backend/controllers/authorQuestionController.js
const AuthorQuestion = require('../models/authorQuestion');
const User = require('../models/user');
const Book = require('../models/book');

// @desc    Ask an author a question
// @route   POST /api/author-questions
// @access  Private
exports.askAuthor = async (req, res) => {
  try {
    const { title, message, targetAuthorId, bookId } = req.body;

    if (!title || !message || !targetAuthorId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, message, and target author'
      });
    }

    // Verify target author exists and is an author
    const author = await User.findById(targetAuthorId);
    if (!author || author.role !== 'author') {
      return res.status(404).json({
        success: false,
        message: 'Author not found'
      });
    }

    // Verify book exists if provided
    if (bookId) {
      const book = await Book.findById(bookId);
      if (!book) {
        return res.status(404).json({
          success: false,
          message: 'Book not found'
        });
      }
    }

    const question = await AuthorQuestion.create({
      title,
      message,
      targetAuthor: targetAuthorId,
      asker: req.user._id,
      book: bookId || null
    });

    await question.populate('targetAuthor', 'name profileImage');
    await question.populate('asker', 'name profileImage');
    if (bookId) {
      await question.populate('book', 'title coverImage');
    }

    res.status(201).json({
      success: true,
      message: 'Question sent to author successfully',
      data: question
    });
  } catch (error) {
    console.error('Error asking author:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to send question'
    });
  }
};

// @desc    Get all questions for logged-in author
// @route   GET /api/author-questions/my-questions
// @access  Private
exports.getMyAuthorQuestions = async (req, res) => {
  try {
    if (req.user.role !== 'author') {
      return res.status(403).json({
        success: false,
        message: 'Only authors can view their questions'
      });
    }

    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const questions = await AuthorQuestion.find({ targetAuthor: req.user._id })
      .populate('asker', 'name email profileImage')
      .populate('book', 'title coverImage')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit));

    const total = await AuthorQuestion.countDocuments({ targetAuthor: req.user._id });

    res.status(200).json({
      success: true,
      count: questions.length,
      total,
      pages: Math.ceil(total / limit),
      data: questions
    });
  } catch (error) {
    console.error('Error fetching author questions:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch questions'
    });
  }
};

// @desc    Get single author question
// @route   GET /api/author-questions/:questionId
// @access  Private
exports.getAuthorQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;

    const question = await AuthorQuestion.findById(questionId)
      .populate('asker', 'name email profileImage')
      .populate('targetAuthor', 'name email profileImage')
      .populate('book', 'title coverImage')
      .populate('answers.author', 'name profileImage');

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Mark as read if viewing author is the target author
    if (question.targetAuthor._id.equals(req.user._id) && !question.isRead) {
      question.isRead = true;
      await question.save();
    }

    res.status(200).json({
      success: true,
      data: question
    });
  } catch (error) {
    console.error('Error fetching author question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch question'
    });
  }
};

// @desc    Add answer to author question
// @route   POST /api/author-questions/:questionId/answers
// @access  Private (Author only)
exports.answerQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Please provide answer text'
      });
    }

    const question = await AuthorQuestion.findById(questionId);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is the target author
    if (!question.targetAuthor.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the target author can answer this question'
      });
    }

    question.answers.push({
      text,
      author: req.user._id
    });

    await question.save();
    await question.populate('answers.author', 'name profileImage');

    res.status(201).json({
      success: true,
      message: 'Answer added successfully',
      data: question
    });
  } catch (error) {
    console.error('Error adding answer:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to add answer'
    });
  }
};

// @desc    Mark author question as resolved
// @route   PUT /api/author-questions/:questionId/resolve
// @access  Private (Author only)
exports.resolveQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;

    const question = await AuthorQuestion.findById(questionId);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is the target author
    if (!question.targetAuthor.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the target author can resolve this question'
      });
    }

    question.isResolved = true;
    await question.save();

    res.status(200).json({
      success: true,
      message: 'Question marked as resolved',
      data: question
    });
  } catch (error) {
    console.error('Error resolving question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to resolve question'
    });
  }
};

// @desc    Delete author question
// @route   DELETE /api/author-questions/:questionId
// @access  Private (Asker or Target Author)
exports.deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const question = await AuthorQuestion.findById(questionId);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is the asker or target author
    if (!question.asker.equals(req.user._id) && !question.targetAuthor.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this question'
      });
    }

    await AuthorQuestion.findByIdAndDelete(questionId);

    res.status(200).json({
      success: true,
      message: 'Question deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete question'
    });
  }
};

// @desc    Get authors list
// @route   GET /api/author-questions/authors-list
// @access  Public
exports.getAuthors = async (req, res) => {
  try {
    const authors = await User.find({ role: 'author' })
      .select('name profileImage _id')
      .limit(50);

    res.status(200).json({
      success: true,
      count: authors.length,
      data: authors
    });
  } catch (error) {
    console.error('Error fetching authors:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch authors'
    });
  }
};
