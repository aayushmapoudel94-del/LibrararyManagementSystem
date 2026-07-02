// backend/routes/ratingRoutes.js
const express = require('express');
const router = express.Router();
const { submitRating, getMyRatings } = require('../controllers/ratingController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/', protect, submitRating);
router.get('/my', protect, getMyRatings);

module.exports = router;
