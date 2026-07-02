// backend/routes/thriftRoutes.js
const express = require('express');
const router = express.Router();
const {
  thriftAction,
  getThriftBooks,
  getMyThrift,
  returnThriftBook,
  getAllThriftAdmin
} = require('../controllers/thriftController');
const { protect, admin } = require('../middlewares/authMiddleware');

router.get('/books', getThriftBooks);
router.post('/', protect, thriftAction);
router.get('/my-thrift', protect, getMyThrift);
router.get('/admin/all', protect, admin, getAllThriftAdmin);
router.put('/:id/return', protect, returnThriftBook);

module.exports = router;
