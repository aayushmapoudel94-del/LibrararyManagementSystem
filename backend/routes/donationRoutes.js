// backend/routes/donationRoutes.js
const express = require('express');
const router = express.Router();
const {
  donateBook,
  getMyDonations,
  getAllDonations,
  approveDonation,
  getApprovedDonatedBooks
} = require('../controllers/donationController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.post('/', protect, donateBook);
router.get('/my-donations', protect, getMyDonations);
router.get('/all', protect, admin, getAllDonations);
router.put('/:id/approve', protect, admin, approveDonation);
router.get('/approved-books', getApprovedDonatedBooks);

module.exports = router;
