// backend/controllers/questionController.js
const Question = require('../models/question');
const Book = require('../models/book');

// @desc    Create a new question
// @route   POST /api/questions
// @access  Private
exports.createQuestion = async (req, res) => {
  try {
    const { title, description, bookId, tags } = req.body;

    if (!title || !bookId) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title and book'
      });
    }

    // Verify book exists
    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const question = await Question.create({
      title,
      description,
      book: bookId,
      asker: req.user._id,
      tags: tags || []
    });

    await question.populate('book', 'title coverImage author');
    await question.populate('asker', 'name profileImage');

    res.status(201).json({
      success: true,
      message: 'Question created successfully',
      data: question
    });
  } catch (error) {
    console.error('Error creating question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create question'
    });
  }
};

// @desc    Get all questions
// @route   GET /api/questions
// @access  Public
exports.getAllQuestions = async (req, res) => {
  try {
    const { bookId, page = 1, limit = 10, isResolved } = req.query;
    const skip = (page - 1) * limit;

    let query = {};
    if (bookId) query.book = bookId;
    if (isResolved !== undefined) query.isResolved = isResolved === 'true';

    const questions = await Question.find(query)
      .populate('book', 'title coverImage')
      .populate('asker', 'name profileImage')
      .populate('answers.author', 'name profileImage')
      .sort('-createdAt')
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Question.countDocuments(query);

    res.status(200).json({
      success: true,
      count: questions.length,
      total,
      pages: Math.ceil(total / limit),
      data: questions
    });
  } catch (error) {
    console.error('Error fetching questions:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch questions'
    });
  }
};

// @desc    Get single question
// @route   GET /api/questions/:questionId
// @access  Public
exports.getQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;

    const question = await Question.findByIdAndUpdate(
      questionId,
      { $inc: { views: 1 } },
      { new: true }
    )
      .populate('book', 'title coverImage')
      .populate('asker', 'name profileImage')
      .populate('answers.author', 'name profileImage');

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    res.status(200).json({
      success: true,
      data: question
    });
  } catch (error) {
    console.error('Error fetching question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch question'
    });
  }
};

// @desc    Add answer to question
// @route   POST /api/questions/:questionId/answers
// @access  Private
exports.addAnswer = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { text } = req.body;

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Please provide answer text'
      });
    }

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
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

// @desc    Mark question as resolved
// @route   PUT /api/questions/:questionId/resolve
// @access  Private (Asker only)
exports.resolveQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { answerId } = req.body;

    const question = await Question.findById(questionId);
    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is the asker
    if (!question.asker.equals(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: 'Only the asker can resolve this question'
      });
    }

    if (answerId) {
      const answer = question.answers.id(answerId);
      if (answer) {
        answer.isAccepted = true;
      }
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

// @desc    Like a question
// @route   POST /api/questions/:questionId/like
// @access  Private
exports.likeQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const question = await Question.findById(questionId);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    const userLiked = question.likes.includes(req.user._id);

    if (userLiked) {
      question.likes = question.likes.filter(id => !id.equals(req.user._id));
    } else {
      question.likes.push(req.user._id);
    }

    await question.save();

    res.status(200).json({
      success: true,
      message: userLiked ? 'Question unliked' : 'Question liked',
      data: question
    });
  } catch (error) {
    console.error('Error liking question:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to like question'
    });
  }
};

// @desc    Delete a question
// @route   DELETE /api/questions/:questionId
// @access  Private (Asker or Admin)
exports.deleteQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;
    const question = await Question.findById(questionId);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: 'Question not found'
      });
    }

    // Check if user is asker or admin
    if (!question.asker.equals(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Not authorized to delete this question'
      });
    }

    await Question.findByIdAndDelete(questionId);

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
