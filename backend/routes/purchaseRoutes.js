// backend/routes/purchaseRoutes.js
const express = require('express');
const router = express.Router();
const {
  purchaseBook,
  getMyPurchases,
  initiatePayment,
  initiateCartPayment,
  verifyEsewa,
  verifyKhalti
} = require('../controllers/purchaseController');
const { protect } = require('../middlewares/authMiddleware');

router.post('/', protect, purchaseBook);
router.get('/my-purchases', protect, getMyPurchases);
router.post('/initiate-payment', protect, initiatePayment);
router.post('/initiate-cart-payment', protect, initiateCartPayment);
router.get('/verify-esewa', verifyEsewa);
router.post('/verify-khalti', protect, verifyKhalti);

module.exports = router;
