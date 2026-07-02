// backend/controllers/forumController.js
const ForumPost = require('../models/forumPost');
const Book = require('../models/book');

// GET /api/forum — list posts (paginated, sortable)
exports.getPosts = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 15));
    const skip = (page - 1) * limit;

    const sortMap = {
      newest: { isPinned: -1, createdAt: -1 },
      oldest: { isPinned: -1, createdAt: 1 },
      popular: { isPinned: -1, 'likesCount': -1, createdAt: -1 },
    };
    const sortKey = req.query.sort || 'newest';

    // Build filter
    const filter = {};
    if (req.query.flair && req.query.flair !== 'All') {
      filter.flair = req.query.flair;
    }
    if (req.query.search) {
      const regex = new RegExp(req.query.search, 'i');
      filter.$or = [{ title: regex }, { body: regex }];
    }

    const total = await ForumPost.countDocuments(filter);

    let query = ForumPost.find(filter)
      .populate('author', 'name profileImage role')
      .populate('recommendedBook', 'title author coverImage')
      .populate('comments.author', 'name profileImage role')
      .skip(skip)
      .limit(limit);

    // For popular sort, we add a virtual-like sort
    if (sortKey === 'popular') {
      // Sort by pinned first, then by likes length desc
      query = query.sort({ isPinned: -1, createdAt: -1 });
    } else {
      query = query.sort(sortMap[sortKey] || sortMap.newest);
    }

    let posts = await query.lean();

    // For popular sort, re-sort in memory by likes count
    if (sortKey === 'popular') {
      posts.sort((a, b) => {
        if (b.isPinned !== a.isPinned) return b.isPinned ? 1 : -1;
        const aScore = (a.likes?.length || 0) - (a.dislikes?.length || 0);
        const bScore = (b.likes?.length || 0) - (b.dislikes?.length || 0);
        return bScore - aScore;
      });
    }

    res.json({
      success: true,
      data: posts,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    console.error('Forum getPosts error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch forum posts' });
  }
};

// GET /api/forum/:id — single post (increment views)
exports.getPost = async (req, res) => {
  try {
    const post = await ForumPost.findByIdAndUpdate(
      req.params.id,
      { $inc: { views: 1 } },
      { new: true }
    )
      .populate('author', 'name profileImage role')
      .populate('recommendedBook', 'title author coverImage')
      .populate('comments.author', 'name profileImage role');

    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found' });
    }

    res.json({ success: true, data: post });
  } catch (err) {
    console.error('Forum getPost error:', err);
    res.status(500).json({ success: false, message: 'Failed to fetch post' });
  }
};

// POST /api/forum — create post (auth required)
exports.createPost = async (req, res) => {
  try {
    const { title, body, flair, recommendedBookId } = req.body;

    if (!title || !body) {
      return res.status(400).json({ success: false, message: 'Title and body are required' });
    }

    const postData = {
      title: title.trim(),
      body: body.trim(),
      author: req.user._id,
      flair: flair || 'Discussion',
    };

    // If a book recommendation is attached, verify it exists
    if (recommendedBookId) {
      const book = await Book.findById(recommendedBookId);
      if (book) {
        postData.recommendedBook = book._id;
      }
    }

    const post = await ForumPost.create(postData);

    const populated = await ForumPost.findById(post._id)
      .populate('author', 'name profileImage role')
      .populate('recommendedBook', 'title author coverImage');

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error('Forum createPost error:', err);
    if (err.name === 'ValidationError') {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ success: false, message: messages.join(', ') });
    }
    res.status(500).json({ success: false, message: 'Failed to create post' });
  }
};

// PUT /api/forum/:id — edit post (author only)
exports.updatePost = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (String(post.author) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to edit this post' });
    }

    const { title, body, flair, recommendedBookId } = req.body;
    if (title) post.title = title.trim();
    if (body) post.body = body.trim();
    if (flair) post.flair = flair;

    if (recommendedBookId === null) {
      post.recommendedBook = null;
    } else if (recommendedBookId) {
      const book = await Book.findById(recommendedBookId);
      if (book) post.recommendedBook = book._id;
    }

    await post.save();

    const populated = await ForumPost.findById(post._id)
      .populate('author', 'name profileImage role')
      .populate('recommendedBook', 'title author coverImage')
      .populate('comments.author', 'name profileImage role');

    res.json({ success: true, data: populated });
  } catch (err) {
    console.error('Forum updatePost error:', err);
    res.status(500).json({ success: false, message: 'Failed to update post' });
  }
};

// DELETE /api/forum/:id — delete post (author or admin)
exports.deletePost = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    if (String(post.author) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this post' });
    }

    await ForumPost.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Post deleted' });
  } catch (err) {
    console.error('Forum deletePost error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete post' });
  }
};

// POST /api/forum/:id/like — toggle like
exports.toggleLike = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const userId = String(req.user._id);
    const likeIndex = post.likes.findIndex(id => String(id) === userId);
    const dislikeIndex = post.dislikes.findIndex(id => String(id) === userId);

    // Remove dislike if present
    if (dislikeIndex !== -1) post.dislikes.splice(dislikeIndex, 1);

    if (likeIndex !== -1) {
      // Already liked → remove
      post.likes.splice(likeIndex, 1);
    } else {
      post.likes.push(req.user._id);
    }

    await post.save();

    res.json({
      success: true,
      likes: post.likes.length,
      dislikes: post.dislikes.length,
      userLiked: likeIndex === -1,
      userDisliked: false
    });
  } catch (err) {
    console.error('Forum toggleLike error:', err);
    res.status(500).json({ success: false, message: 'Failed to toggle like' });
  }
};

// POST /api/forum/:id/dislike — toggle dislike
exports.toggleDislike = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const userId = String(req.user._id);
    const dislikeIndex = post.dislikes.findIndex(id => String(id) === userId);
    const likeIndex = post.likes.findIndex(id => String(id) === userId);

    // Remove like if present
    if (likeIndex !== -1) post.likes.splice(likeIndex, 1);

    if (dislikeIndex !== -1) {
      post.dislikes.splice(dislikeIndex, 1);
    } else {
      post.dislikes.push(req.user._id);
    }

    await post.save();

    res.json({
      success: true,
      likes: post.likes.length,
      dislikes: post.dislikes.length,
      userLiked: false,
      userDisliked: dislikeIndex === -1
    });
  } catch (err) {
    console.error('Forum toggleDislike error:', err);
    res.status(500).json({ success: false, message: 'Failed to toggle dislike' });
  }
};

// POST /api/forum/:id/comments — add comment
exports.addComment = async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || text.trim().length === 0) {
      return res.status(400).json({ success: false, message: 'Comment text is required' });
    }

    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    post.comments.push({
      text: text.trim(),
      author: req.user._id
    });

    await post.save();

    const populated = await ForumPost.findById(post._id)
      .populate('author', 'name profileImage role')
      .populate('recommendedBook', 'title author coverImage')
      .populate('comments.author', 'name profileImage role');

    res.status(201).json({ success: true, data: populated });
  } catch (err) {
    console.error('Forum addComment error:', err);
    res.status(500).json({ success: false, message: 'Failed to add comment' });
  }
};

// DELETE /api/forum/:id/comments/:commentId — delete comment (comment author or post author or admin)
exports.deleteComment = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    const userId = String(req.user._id);
    const isCommentAuthor = String(comment.author) === userId;
    const isPostAuthor = String(post.author) === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isCommentAuthor && !isPostAuthor && !isAdmin) {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this comment' });
    }

    post.comments.pull(req.params.commentId);
    await post.save();

    res.json({ success: true, message: 'Comment deleted' });
  } catch (err) {
    console.error('Forum deleteComment error:', err);
    res.status(500).json({ success: false, message: 'Failed to delete comment' });
  }
};

// POST /api/forum/:id/comments/:commentId/like — toggle like on comment
exports.toggleCommentLike = async (req, res) => {
  try {
    const post = await ForumPost.findById(req.params.id);
    if (!post) return res.status(404).json({ success: false, message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ success: false, message: 'Comment not found' });

    const userId = String(req.user._id);
    const idx = comment.likes.findIndex(id => String(id) === userId);

    if (idx !== -1) {
      comment.likes.splice(idx, 1);
    } else {
      comment.likes.push(req.user._id);
    }

    await post.save();

    res.json({
      success: true,
      likes: comment.likes.length,
      userLiked: idx === -1
    });
  } catch (err) {
    console.error('Forum toggleCommentLike error:', err);
    res.status(500).json({ success: false, message: 'Failed to toggle comment like' });
  }
};

// GET /api/forum/books/search?q=... — search books for recommendation
exports.searchBooks = async (req, res) => {
  try {
    const q = req.query.q || '';
    if (q.length < 2) {
      return res.json({ success: true, data: [] });
    }

    const regex = new RegExp(q, 'i');
    const books = await Book.find({
      $or: [{ title: regex }, { author: regex }]
    })
      .select('title author coverImage')
      .limit(10)
      .lean();

    res.json({ success: true, data: books });
  } catch (err) {
    console.error('Forum searchBooks error:', err);
    res.status(500).json({ success: false, message: 'Failed to search books' });
  }
};
