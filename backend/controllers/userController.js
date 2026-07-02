// backend/controllers/userController.js
const User = require('../models/user');
const Notification = require('../models/notification');

// @desc    Get current user profile
// @route   GET /api/users/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('-password -verificationToken -verificationTokenExpires');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.json({ success: true, data: user });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ success: false, message: 'Failed to get profile' });
  }
};

// @desc    Update user profile
// @route   PUT /api/users/me
// @access  Private
exports.updateProfile = async (req, res) => {
  try {
    const { name, profileImage } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name !== undefined) user.name = name;
    
    // Set profileImage based on upload or string
    if (req.file) {
      user.profileImage = `/uploads/profiles/${req.file.filename}`;
    } else if (profileImage !== undefined) {
      user.profileImage = profileImage;
    }

    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.verificationToken;
    delete safeUser.verificationTokenExpires;

    res.json({ success: true, message: 'Profile updated', data: safeUser });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to update profile' });
  }
};

// @desc    Update password (for email users only)
// @route   PUT /api/users/me/password
// @access  Private
exports.updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.googleId) {
      return res.status(400).json({ success: false, message: 'Google users cannot change password here' });
    }

    const isValid = await user.comparePassword(currentPassword);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    res.json({ success: true, message: 'Password updated' });
  } catch (error) {
    console.error('Update password error:', error);
    res.status(500).json({ success: false, message: 'Failed to update password' });
  }
};

// @desc    Apply to become an author (pending admin approval)
// @route   POST /api/users/become-author
// @access  Private
exports.becomeAuthor = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.role === 'author') {
      return res.status(400).json({ success: false, message: 'You are already an author' });
    }

    if (user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admins cannot become authors' });
    }

    // Allow new application or updates while pending/rejected.
    if (user.authorProfile && user.authorProfile.status === 'approved') {
      return res.status(400).json({ success: false, message: 'Your author application has already been approved. Your role should be author.' });
    }

    const { penName, bio, website, twitter, linkedin, goodreads } = req.body;

    if (!penName || !penName.trim()) {
      return res.status(400).json({ success: false, message: 'Pen name is required' });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload one valid proof document for author registration.' });
    }

    const documentUrl = `/uploads/authorDocs/${req.file.filename}`;

    // Create or update author profile
    user.authorProfile = {
      status: 'pending',
      penName: penName.trim(),
      bio: (bio || '').trim(),
      website: (website || '').trim(),
      socialLinks: {
        twitter: (twitter || '').trim(),
        linkedin: (linkedin || '').trim(),
        goodreads: (goodreads || '').trim()
      },
      documentUrl,
      documentName: req.file.originalname,
      appliedAt: new Date()
    };
    await user.save();

    const safeUser = user.toObject();
    delete safeUser.password;
    delete safeUser.verificationToken;
    delete safeUser.verificationTokenExpires;

    res.json({
      success: true,
      message: 'Your author application has been submitted and is pending admin approval.',
      data: safeUser
    });
  } catch (error) {
    console.error('Become author error:', error);
    res.status(500).json({ success: false, message: error.message || 'Failed to register as author' });
  }
};

// @desc    Delete user account
// @route   DELETE /api/users/me
// @access  Private
exports.deleteAccount = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    await User.findByIdAndDelete(req.user._id);

    res.json({ success: true, message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete account' });
  }
};

// @desc    Get all pending author requests
// @route   GET /api/users/admin/authors/pending
// @access  Private/Admin
exports.getPendingAuthors = async (req, res) => {
  try {
    const pendingAuthors = await User.find({
      role: 'user',
      authorProfile: { $exists: true },
      'authorProfile.status': 'pending'
    }).select('-password');
    res.json({ success: true, data: pendingAuthors });
  } catch (error) {
    console.error('Get pending authors error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch pending authors' });
  }
};

// @desc    Approve author application
// @route   PUT /api/users/admin/authors/:id/approve
// @access  Private/Admin
exports.approveAuthor = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    user.role = 'author';
    if(user.authorProfile) {
       user.authorProfile.status = 'approved';
    }
    await user.save();
    
    // Notify the user
    await Notification.create({
      type: 'author_approved',
      title: 'Author Application Approved',
      message: `Congratulations ${user.name}! Your author application has been approved. You can now access the Author Dashboard to add books. Please refresh or relogin to see the updates.`,
      recipient: user._id,
      link: '/author/dashboard'
    });
    
    res.json({ success: true, message: 'Author approved successfully' });
  } catch (error) {
    console.error('Approve author error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve author' });
  }
};

// @desc    Reject author application
// @route   PUT /api/users/admin/authors/:id/reject
// @access  Private/Admin
exports.rejectAuthor = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    if(user.authorProfile) {
       user.authorProfile.status = 'rejected';
    }
    await user.save();
    
    // Notify the user
    await Notification.create({
      type: 'author_rejected',
      title: 'Author Application Rejected',
      message: `We're sorry ${user.name}, but your author application has been rejected at this time.`,
      recipient: user._id
    });
    
    res.json({ success: true, message: 'Author rejected successfully' });
  } catch (error) {
    console.error('Reject author error:', error);
    res.status(500).json({ success: false, message: 'Failed to reject author' });
  }
};
