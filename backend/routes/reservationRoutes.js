const express = require('express');
const router = express.Router();
const { protect } = require('../middlewares/authMiddleware');
const {
  createReservation,
  getMyReservations,
  cancelReservation
} = require('../controllers/reservationController');

router.post('/', protect, createReservation);
router.get('/my', protect, getMyReservations);
router.delete('/:id', protect, cancelReservation);

module.exports = router;
