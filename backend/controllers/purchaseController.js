// backend/controllers/purchaseController.js
const crypto = require('crypto');
const Purchase = require('../models/purchase');
const Book = require('../models/book');
const Borrow = require('../models/borrow');
const Notification = require('../models/notification');
const User = require('../models/user');
const { sendPaymentSuccessNotification, sendPhysicalBorrowPaymentConfirmation } = require('../config/emailConfig');

const FRONTEND_URL = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(/\/+$/, '');
const BACKEND_URL = (process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');
const ESEWA_FORM_URL = process.env.ESEWA_FORM_URL || 'https://rc-epay.esewa.com.np/api/epay/main/v2/form';
const ESEWA_PRODUCT_CODE = process.env.ESEWA_PRODUCT_CODE || 'EPAYTEST';
const ESEWA_SECRET = process.env.ESEWA_SECRET || '8gBm/:&EnhH.1/q';
/** Live default; for test-pay.khalti.com use https://dev.khalti.com/api/v2 (see env.example). */
const KHALTI_BASE = (process.env.KHALTI_BASE || 'https://a.khalti.com/api/v2').replace(/\/+$/, '');
/** Khalti server secret — use `KHALTI_SECRET` or `KHALTI_SECRET_KEY` in `.env`. */
const KHALTI_SECRET = String(process.env.KHALTI_SECRET || process.env.KHALTI_SECRET_KEY || '').trim();
/** NPR borrow fee for eSewa `purpose: borrow` — set `BORROW_FEE_NPR` in `backend/.env` to match frontend `VITE_BORROW_FEE_NPR`. */
const BORROW_FEE_NPR = Number(process.env.BORROW_FEE_NPR) || 100;
/** Fixed NPR per book purchase (physical or e-book). Always Rs. 500 for every book purchase. */
const BOOK_SALE_PRICE_NPR = 500;
/** Defense/demo mode: complete eSewa payments without redirecting to provider. */
const ESEWA_DEMO_MODE = String(process.env.ESEWA_DEMO_MODE || '').trim() === '1';

/** physical vs e-book purchase when bookType is "both"; single-type books ignore `requested`. */
function normalizePurchaseFormat(book, requested) {
  const t = book.bookType || 'physical';
  if (t === 'physical') return { ok: true, format: 'physical' };
  if (t === 'ebook') return { ok: true, format: 'ebook' };
  const r = String(requested || '').toLowerCase();
  if (r !== 'physical' && r !== 'ebook') {
    return { ok: false, message: 'Choose physical or e-book for this title (this book has both).' };
  }
  return { ok: true, format: r };
}

/** NPR amount for a sale — fixed per book (physical and e-book). Matches frontend `resolveSaleNprClient`. */
function resolveSaleNpr() {
  return Math.round(BOOK_SALE_PRICE_NPR);
}

function hasEbookContent(book) {
  return !!(book?.ebookContent && (book.ebookContent.url || book.ebookContent.publicId));
}

function isPurchaseAllowedForFormat(book, format) {
  if (format === 'ebook') {
    const supportsEbook = book?.bookType === 'ebook' || book?.bookType === 'both';
    return supportsEbook && hasEbookContent(book);
  }
  return !!book?.isForSale;
}

function esewaSignature(totalAmount, transactionUuid, productCode) {
  const data = `total_amount=${totalAmount},transaction_uuid=${transactionUuid},product_code=${productCode}`;
  return crypto.createHmac('sha256', ESEWA_SECRET).update(data).digest('base64');
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function khaltiLookupByPidx(pidx) {
  const lookupRes = await fetch(`${KHALTI_BASE}/epayment/lookup/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Key ${KHALTI_SECRET}`
    },
    body: JSON.stringify({ pidx })
  });
  const text = await lookupRes.text();
  try {
    return JSON.parse(text);
  } catch {
    return { status: 'Error', detail: text ? text.slice(0, 300) : 'Invalid lookup response' };
  }
}

/** Khalti may still report Pending right after redirect; retry briefly before failing. */
async function khaltiLookupUntilSettled(pidx, { maxAttempts = 5, intervalMs = 1200 } = {}) {
  let lookup = await khaltiLookupByPidx(pidx);
  for (let i = 0; i < maxAttempts - 1; i++) {
    if (lookup && lookup.status === 'Completed') return lookup;
    if (lookup && lookup.status === 'Pending') {
      await delay(intervalMs);
      lookup = await khaltiLookupByPidx(pidx);
      continue;
    }
    break;
  }
  return lookup;
}

function buildPaymentEmailLines(purchases) {
  return purchases.map((p) => {
    const title = p.book && p.book.title ? p.book.title : 'Your book';
    if (p.purpose === 'borrow') {
      const bt = p.borrowBookType || 'physical';
      return { bookTitle: title, kind: bt === 'ebook' ? 'borrow_ebook' : 'borrow_physical' };
    }
    const fmt = p.purchaseFormat || 'physical';
    return { bookTitle: title, kind: fmt === 'ebook' ? 'purchase_ebook' : 'purchase_physical' };
  });
}

/** From `EMAIL_USER`; to the user’s login email in DB. Awaited so SMTP finishes before the HTTP response (avoids dropped sends). */
async function sendPaymentSuccessEmailsNow(purchases) {
  if (!purchases?.length) {
    console.warn('[email] payment success: no purchases, skip receipt email');
    return;
  }
  const raw = purchases[0].user;
  const uid = raw && typeof raw === 'object' && raw._id ? raw._id : raw;
  if (!uid) {
    console.warn('[email] payment success: purchase has no user id');
    return;
  }
  try {
    const user = await User.findById(uid).select('name email');
    if (!user?.email) {
      console.warn('[email] payment success: user record has no email', String(uid));
      return;
    }
    const lines = buildPaymentEmailLines(purchases);
    const result = await sendPaymentSuccessNotification(user.email, user.name, lines);
    if (!result.success) {
      console.warn('[email] payment success: send failed —', result.error);
    }
  } catch (e) {
    console.error('[email] payment success:', e.message);
  }
}

/** Create Borrow + notification after paid borrow (eSewa / Khalti). Idempotent if borrow already exists. */
async function finalizeBorrowFromPaymentPurchase(purchase) {
  if (purchase.purpose !== 'borrow' || !purchase.borrowerName || !purchase.borrowerEmail) return;
  const bookId = purchase.book?._id || purchase.book;
  if (!bookId) return;
  const book = await Book.findById(bookId);
  if (!book) return;
  const bookType = purchase.borrowBookType || 'physical';
  const existingBorrow = await Borrow.findOne({
    user: purchase.user,
    book: bookId,
    status: 'borrowed',
    bookType
  });
  if (existingBorrow) return;
  if (bookType === 'physical' && (book.availableCopies || 0) <= 0) {
    console.warn('[borrow] finalize: no physical copies left for book', String(bookId));
    return;
  }
  if (bookType === 'physical') {
    book.availableCopies = Math.max(0, (book.availableCopies || 0) - 1);
    book.borrowCount = (book.borrowCount || 0) + 1;
    if (book.availableCopies === 0) book.status = 'borrowed';
    await book.save();
  }
  await Borrow.create({
    user: purchase.user,
    book: bookId,
    bookType,
    borrowerName: purchase.borrowerName,
    borrowerEmail: purchase.borrowerEmail,
    borrowerPhone: purchase.borrowerPhone || '',
    borrowerAddress: purchase.borrowerAddress,
    borrowerNotes: purchase.borrowerNotes,
    dueDate: bookType === 'ebook' ? null : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
  });
  await Notification.create({
    type: 'borrow_confirmed',
    title: 'Book borrowed!',
    message: `You borrowed "${book.title}".${bookType === 'physical' ? ' Please return by the due date.' : ''}`,
    book: bookId,
    recipient: purchase.user,
    link: '/my-library'
  });

  // Send physical book borrow confirmation email
  if (bookType === 'physical') {
    try {
      await sendPhysicalBorrowPaymentConfirmation(
        purchase.borrowerEmail,
        purchase.borrowerName,
        book.title,
        purchase.price
      );
    } catch (e) {
      console.error('[email] Physical borrow confirmation email failed:', e.message);
    }
  }
}

// @desc    Initiate payment (eSewa or Khalti) – purchase book OR pay borrow fee
// @route   POST /api/purchase/initiate-payment
// @access  Private
exports.initiatePayment = async (req, res) => {
  try {
    // Admins cannot purchase or borrow books
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admins cannot purchase or borrow books. These features are only for regular users.'
      });
    }

    const {
      bookId,
      gateway,
      purpose = 'purchase',
      borrowBookType = 'physical',
      purchaseFormat: bodyPurchaseFormat,
      borrowerName,
      borrowerEmail,
      borrowerPhone,
      borrowerAddress,
      borrowerNotes
    } = req.body;
    const userId = req.user._id;
    if (!['esewa', 'khalti'].includes(gateway)) {
      return res.status(400).json({ success: false, message: 'Invalid gateway. Use esewa or khalti.' });
    }

    const book = await Book.findById(bookId).select(
      'title price ebookPrice physicalPrice isForSale isApproved availableCopies bookType ebookContent'
    );
    if (!book) {
      return res.status(404).json({ success: false, message: 'Book not found' });
    }

    let amount;
    let purchasePayload = {
      user: userId,
      book: bookId,
      paymentMethod: gateway,
      paymentGateway: gateway,
      status: 'pending',
      purpose: purpose === 'borrow' ? 'borrow' : 'purchase'
    };

    if (purpose === 'borrow') {
      if (!book.isApproved) {
        return res.status(400).json({ success: false, message: 'Book is not approved for borrowing.' });
      }
      const bookType = borrowBookType === 'ebook' ? 'ebook' : 'physical';
      if (bookType === 'physical' && (book.availableCopies || 0) <= 0) {
        return res.status(400).json({ success: false, message: 'No copies available for borrowing.' });
      }
      if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
        return res.status(400).json({ success: false, message: 'Please provide name, email, phone, and address for borrow.' });
      }
      const existingBorrow = await Borrow.findOne({ user: userId, book: bookId, status: 'borrowed' });
      if (existingBorrow) {
        return res.status(400).json({ success: false, message: 'You have already borrowed this book.' });
      }
      amount = BORROW_FEE_NPR;
      purchasePayload.price = amount;
      purchasePayload.borrowBookType = bookType;
      purchasePayload.borrowerName = borrowerName.trim();
      purchasePayload.borrowerEmail = borrowerEmail.trim();
      purchasePayload.borrowerPhone = borrowerPhone.trim();
      purchasePayload.borrowerAddress = borrowerAddress.trim();
      purchasePayload.borrowerNotes = (borrowerNotes && borrowerNotes.trim()) || undefined;
    } else {
      const pf = normalizePurchaseFormat(book, bodyPurchaseFormat);
      if (!pf.ok) {
        return res.status(400).json({ success: false, message: pf.message });
      }
      if (!isPurchaseAllowedForFormat(book, pf.format)) {
        return res.status(400).json({
          success: false,
          message: pf.format === 'ebook'
            ? 'E-book is not available for purchase yet.'
            : 'Book is not available for purchase.'
        });
      }
      amount = resolveSaleNpr(book, pf.format);
      if (amount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid or zero price for this format. Set price (and optional e-book / physical prices) on the book.'
        });
      }
      purchasePayload.price = amount;
      purchasePayload.purchaseFormat = pf.format;
    }

    const transactionUuid = `lib-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
    purchasePayload.transactionId = transactionUuid;

    const purchase = await Purchase.create(purchasePayload);

    if (gateway === 'esewa') {
      if (ESEWA_DEMO_MODE) {
        // Complete instantly (no provider redirect) for defense/demo environments.
        purchase.status = 'completed';
        await purchase.save();

        await purchase.populate('book', 'title');
        await finalizeBorrowFromPaymentPurchase(purchase);
        await sendPaymentSuccessEmailsNow([purchase]);

        return res.status(200).json({
          success: true,
          gateway: 'esewa',
          demo: true,
          purchaseId: purchase._id.toString()
        });
      }
      const totalAmount = Math.round(Number(amount));
      const signature = esewaSignature(totalAmount, transactionUuid, ESEWA_PRODUCT_CODE);
      const successUrl = `${BACKEND_URL}/api/purchase/verify-esewa?oid=${encodeURIComponent(transactionUuid)}`;
      const failureUrl = `${FRONTEND_URL}/books/${bookId}?payment=failed&gateway=esewa`;
      const formParams = {
        amount: totalAmount,
        tax_amount: 0,
        total_amount: totalAmount,
        transaction_uuid: transactionUuid,
        product_code: ESEWA_PRODUCT_CODE,
        product_service_charge: 0,
        product_delivery_charge: 0,
        success_url: successUrl,
        failure_url: failureUrl,
        signed_field_names: 'total_amount,transaction_uuid,product_code',
        signature
      };
      console.log('[eSewa] Initiate payment:', { totalAmount, transactionUuid, successUrl });
      return res.status(200).json({
        success: true,
        gateway: 'esewa',
        formAction: ESEWA_FORM_URL,
        formParams,
        purchaseId: purchase._id.toString()
      });
    }

    if (gateway === 'khalti') {
      if (!KHALTI_SECRET) {
        return res.status(503).json({
          success: false,
          message: 'Khalti is not configured. Set KHALTI_SECRET (or KHALTI_SECRET_KEY) in backend .env'
        });
      }
      const amountPaisa = Math.round(Number(amount) * 100);
      const initRes = await fetch(`${KHALTI_BASE}/epayment/initiate/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Key ${KHALTI_SECRET}`
        },
        body: JSON.stringify({
          return_url: `${FRONTEND_URL}/books/${bookId}?payment=verify&gateway=khalti`,
          website_url: FRONTEND_URL,
          amount: amountPaisa,
          purchase_order_id: transactionUuid,
          purchase_order_name: `Book: ${book.title}`
        })
      });
      const initData = await initRes.json();
      if (!initData.payment_url) {
        await Purchase.findByIdAndUpdate(purchase._id, { status: 'cancelled' });
        return res.status(400).json({
          success: false,
          message: initData.detail || 'Failed to initiate Khalti payment'
        });
      }
      purchase.pidx = initData.pidx;
      await purchase.save();
      return res.status(200).json({
        success: true,
        gateway: 'khalti',
        paymentUrl: initData.payment_url,
        pidx: initData.pidx,
        purchaseId: purchase._id.toString()
      });
    }

    res.status(400).json({ success: false, message: 'Invalid gateway' });
  } catch (error) {
    console.error('Initiate payment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to initiate payment'
    });
  }
};

// @desc    Initiate cart checkout (eSewa or Khalti)
// @route   POST /api/purchase/initiate-cart-payment
// @access  Private
exports.initiateCartPayment = async (req, res) => {
  try {
    // Admins cannot purchase books
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admins cannot purchase books. This feature is only for regular users.'
      });
    }

    const { gateway, cart } = req.body;
    const userId = req.user._id;
    if (!['esewa', 'khalti'].includes(gateway)) {
      return res.status(400).json({ success: false, message: 'Choose gateway: esewa or khalti.' });
    }
    if (!Array.isArray(cart) || cart.length === 0) {
      return res.status(400).json({ success: false, message: 'Cart is empty.' });
    }

    const transactionUuid = `cart-${Date.now()}-${crypto.randomBytes(5).toString('hex')}`;
    let totalAmount = 0;
    const created = [];
    const gw = gateway === 'khalti' ? 'khalti' : 'esewa';

    for (const item of cart) {
      const bookId = item.bookId || item.book;
      if (!bookId) continue;
      const book = await Book.findById(bookId).select('title price ebookPrice physicalPrice isForSale bookType ebookContent');
      if (!book) continue;
      const pf = normalizePurchaseFormat(book, item.purchaseFormat);
      if (!pf.ok) continue;
      if (!isPurchaseAllowedForFormat(book, pf.format)) continue;
      const linePrice = resolveSaleNpr(book, pf.format);
      if (linePrice <= 0) continue;
      const purchase = await Purchase.create({
        user: userId,
        book: bookId,
        price: linePrice,
        purchaseFormat: pf.format,
        paymentMethod: gw,
        paymentGateway: gw,
        transactionId: transactionUuid,
        status: 'pending',
        purpose: 'purchase',
        isCartPayment: true
      });
      created.push({ purchase, book });
      totalAmount += linePrice;
    }

    if (created.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid books in cart.' });
    }

    const totalRounded = Math.round(totalAmount);
    const firstTitle = created[0].book?.title || 'Cart';

    if (gateway === 'esewa') {
      const signature = esewaSignature(totalRounded, transactionUuid, ESEWA_PRODUCT_CODE);
      const successUrl = `${BACKEND_URL}/api/purchase/verify-esewa?oid=${encodeURIComponent(transactionUuid)}&cart=1`;
      const failureUrl = `${FRONTEND_URL}/cart?payment=failed`;

      console.log('[eSewa] Initiate cart payment:', { totalRounded, transactionUuid, successUrl });

      return res.status(200).json({
        success: true,
        gateway: 'esewa',
        formAction: ESEWA_FORM_URL,
        formParams: {
          amount: totalRounded,
          tax_amount: 0,
          total_amount: totalRounded,
          transaction_uuid: transactionUuid,
          product_code: ESEWA_PRODUCT_CODE,
          product_service_charge: 0,
          product_delivery_charge: 0,
          success_url: successUrl,
          failure_url: failureUrl,
          signed_field_names: 'total_amount,transaction_uuid,product_code',
          signature
        }
      });
    }

    if (!KHALTI_SECRET) {
      await Purchase.updateMany(
        { transactionId: transactionUuid },
        { $set: { status: 'cancelled' } }
      );
      return res.status(503).json({
        success: false,
        message: 'Khalti is not configured. Set KHALTI_SECRET (or KHALTI_SECRET_KEY) in backend .env'
      });
    }

    const amountPaisa = Math.round(Number(totalRounded) * 100);
    const initRes = await fetch(`${KHALTI_BASE}/epayment/initiate/`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Key ${KHALTI_SECRET}`
      },
      body: JSON.stringify({
        return_url: `${FRONTEND_URL}/cart?payment=verify&gateway=khalti`,
        website_url: FRONTEND_URL,
        amount: amountPaisa,
        purchase_order_id: transactionUuid,
        purchase_order_name: `Cart: ${firstTitle}${created.length > 1 ? ` +${created.length - 1} more` : ''}`
      })
    });
    const initData = await initRes.json();
    if (!initData.payment_url) {
      await Purchase.updateMany(
        { transactionId: transactionUuid },
        { $set: { status: 'cancelled' } }
      );
      return res.status(400).json({
        success: false,
        message: initData.detail || 'Failed to initiate Khalti payment'
      });
    }
    const pidx = initData.pidx;
    await Purchase.updateMany(
      { transactionId: transactionUuid },
      { $set: { pidx } }
    );

    return res.status(200).json({
      success: true,
      gateway: 'khalti',
      paymentUrl: initData.payment_url,
      pidx
    });
  } catch (error) {
    console.error('Initiate cart payment error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to initiate cart payment'
    });
  }
};

// @desc    Verify eSewa callback (redirect from eSewa success URL)
// @route   GET /api/purchase/verify-esewa
// @access  Public (called by eSewa redirect)
exports.verifyEsewa = async (req, res) => {
  try {
    const { oid, refId, cart } = req.query;
    console.log('[eSewa] Verify callback:', { oid, refId, cart });
    if (!oid) {
      return res.redirect(`${FRONTEND_URL}/homepage?payment=failed&reason=missing_oid`);
    }
    const purchases = await Purchase.find({ transactionId: oid });
    if (purchases.length === 0) {
      return res.redirect(`${FRONTEND_URL}/homepage?payment=failed&reason=invalid_order`);
    }
    const isCart = cart === '1' || purchases[0].isCartPayment;
    if (isCart) {
      const tid = refId || oid;
      await Purchase.updateMany(
        { transactionId: oid },
        { $set: { status: 'completed', transactionId: tid } }
      );
      const cartPurchases = await Purchase.find({ transactionId: tid }).populate('book', 'title');
      await sendPaymentSuccessEmailsNow(cartPurchases);
      return res.redirect(`${FRONTEND_URL}/cart?payment=success`);
    }
    const purchase = purchases[0];
    if (purchase.status === 'completed') {
      await purchase.populate('book');
      return res.redirect(`${FRONTEND_URL}/books/${purchase.book._id}?payment=success`);
    }
    purchase.status = 'completed';
    purchase.transactionId = refId || purchase.transactionId;
    await purchase.save();
    await purchase.populate('book', 'title');

    await finalizeBorrowFromPaymentPurchase(purchase);
    await sendPaymentSuccessEmailsNow([purchase]);

    return res.redirect(`${FRONTEND_URL}/books/${purchase.book._id}?payment=success`);
  } catch (error) {
    console.error('Verify eSewa error:', error);
    return res.redirect(`${FRONTEND_URL}/homepage?payment=failed&reason=error`);
  }
};

// @desc    Verify Khalti (frontend calls with pidx after Khalti redirect)
// @route   POST /api/purchase/verify-khalti
// @access  Private
exports.verifyKhalti = async (req, res) => {
  try {
    const { pidx } = req.body;
    if (!pidx) {
      return res.status(400).json({ success: false, message: 'Missing pidx' });
    }
    const purchases = await Purchase.find({ pidx }).populate('book');
    if (purchases.length === 0) {
      return res.status(404).json({ success: false, message: 'Purchase not found' });
    }
    if (purchases.every((p) => p.status === 'completed')) {
      return res.status(200).json({
        success: true,
        data: purchases[0],
        alreadyCompleted: true,
        cartCount: purchases.length
      });
    }
    const lookup = await khaltiLookupUntilSettled(pidx);
    if (!lookup || lookup.status !== 'Completed') {
      const st = lookup?.status || 'unknown';
      const detail = lookup?.detail ? String(lookup.detail) : '';
      console.warn('[Khalti] verify lookup failed:', { pidx, status: st, detail, KHALTI_BASE });
      let message = detail || `Payment not completed (${st}).`;
      if (st === 'Pending') {
        message =
          'Payment is still processing. Wait a few seconds, refresh this page, or try again from My Library.';
      }
      if (st === 'Error' || /not\s*found|invalid/i.test(detail)) {
        message += ' If you use test-pay.khalti.com, set KHALTI_BASE=https://dev.khalti.com/api/v2 in backend .env and restart.';
      }
      return res.status(400).json({
        success: false,
        message,
        status: st
      });
    }
    await Purchase.updateMany({ pidx }, { $set: { status: 'completed' } });
    const completedPurchases = await Purchase.find({ pidx }).populate('book', 'title');
    for (const p of completedPurchases) {
      await finalizeBorrowFromPaymentPurchase(p);
    }
    await sendPaymentSuccessEmailsNow(completedPurchases);

    const updated = await Purchase.findOne({ pidx }).populate('book');
    return res.status(200).json({
      success: true,
      data: updated,
      cartCount: purchases.length
    });
  } catch (error) {
    console.error('Verify Khalti error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Verification failed'
    });
  }
};

// @desc    Purchase a book
// @route   POST /api/purchase
// @access  Private
exports.purchaseBook = async (req, res) => {
  try {
    const { bookId, paymentMethod = 'online', purchaseFormat: bodyPurchaseFormat } = req.body;
    const userId = req.user._id;

    // Admins cannot purchase books
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admins cannot purchase books. This feature is only for regular users.'
      });
    }

    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({
        success: false,
        message: 'Book not found'
      });
    }

    const pf = normalizePurchaseFormat(book, bodyPurchaseFormat);
    if (!pf.ok) {
      return res.status(400).json({ success: false, message: pf.message });
    }
    if (!isPurchaseAllowedForFormat(book, pf.format)) {
      return res.status(400).json({
        success: false,
        message: pf.format === 'ebook'
          ? 'E-book is not available for purchase yet.'
          : 'This book is not for sale'
      });
    }
    const priceAmount = resolveSaleNpr(book, pf.format);
    if (priceAmount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid book price for this format'
      });
    }

    // Create purchase record
    const purchase = await Purchase.create({
      user: userId,
      book: bookId,
      price: priceAmount,
      purchaseFormat: pf.format,
      paymentMethod,
      status: 'completed'
    });

    await purchase.populate('book', 'title author coverImage');
    await purchase.populate('user', 'name email');

    res.status(201).json({
      success: true,
      message: 'Book purchased successfully!',
      data: purchase
    });

  } catch (error) {
    console.error('Purchase error:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to purchase book'
    });
  }
};

// @desc    Get user's purchased books
// @route   GET /api/purchase/my-purchases
// @access  Private
exports.getMyPurchases = async (req, res) => {
  try {
    const userId = req.user._id;
    const purchases = await Purchase.find({ user: userId, status: 'completed' })
      .populate('book', 'title author coverImage category genre bookType ebookContent averageRating ratingCount')
      .sort('-purchaseDate');

    // Remove duplicate books - keep only the most recent purchase for each unique book
    const seenBooks = new Set();
    const uniquePurchases = purchases.filter((p) => {
      if (!p.book || !p.book._id) return true; // Keep entries without books
      if (seenBooks.has(p.book._id.toString())) return false; // Skip if already seen
      seenBooks.add(p.book._id.toString());
      return true;
    });

    const data = uniquePurchases.map((p) => {
      const po = p.toObject();
      if (po.book && po.book.ebookContent) {
        po.book.hasEbook = !!po.book.ebookContent.url;
        delete po.book.ebookContent;
      } else if (po.book) {
        po.book.hasEbook = false;
      }
      return po;
    });

    res.status(200).json({
      success: true,
      count: data.length,
      data
    });
  } catch (error) {
    console.error('Error fetching purchases:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch purchases'
    });
  }
};
