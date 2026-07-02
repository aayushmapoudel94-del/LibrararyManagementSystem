import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import { defaultPurchaseFormat, canBuyPhysical, canBuyEbook } from '../utils/purchasePrice.js';
import { useCart } from '../context/CartContext.jsx';
import { showToast } from '../components/Toast.jsx';
import CartIcon from '../components/CartIcon.jsx';
import './BookDetailsPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const BORROW_FEE_NPR = Number(import.meta.env.VITE_BORROW_FEE_NPR) || 100;
const LIBRARY_CONTACT_NUMBER = import.meta.env.VITE_LIBRARY_CONTACT_NUMBER || '+977 9800000000';
const authHeaders = () => {
  const token = localStorage.getItem('token');
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const getApiErrorMessage = (err, fallback = 'Something went wrong.') =>
  err?.response?.data?.message || err?.message || fallback;

const BookDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, cart } = useCart();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [user, setUser] = useState(null);
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState(null);
  const [ebookAccess, setEbookAccess] = useState(null); // { hasAccess: true/false } when user logged in and book has ebook
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [showPayGatewayModal, setShowPayGatewayModal] = useState(false);
  const [payModalFormat, setPayModalFormat] = useState(null);
  const [borrowBookType, setBorrowBookType] = useState('physical');
  const [showBorrowOrBuyModal, setShowBorrowOrBuyModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [borrowForm, setBorrowForm] = useState({
    borrowerName: '',
    borrowerEmail: '',
    borrowerPhone: '',
    borrowerAddress: '',
    borrowerNotes: ''
  });
  const [waitlistLoading, setWaitlistLoading] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      try {
        setUser(JSON.parse(userData));
      } catch (e) {
        console.error('Error parsing user data:', e);
      }
    }
    fetchBookDetails();
  }, [id]);

  useEffect(() => {
    if (!book || !user || !book.hasEbook || !id) return;
    const token = localStorage.getItem('token');
    if (!token) return;
    let cancelled = false;
    (async () => {
      try {
        const { data } = await axios.get(`${API_URL}/books/${id}/ebook-access`, {
          headers: authHeaders()
        });
        if (!cancelled && data.success) setEbookAccess({ hasAccess: !!data.hasAccess });
      } catch (e) {
        if (!cancelled) setEbookAccess({ hasAccess: false });
      }
    })();
    return () => { cancelled = true; };
  }, [book, user, id]);

  useEffect(() => {
    const payment = searchParams.get('payment');
    const gateway = searchParams.get('gateway');
    const pidx = searchParams.get('pidx');
    if (payment === 'success') {
      setPaymentMessage({ type: 'success', text: 'Payment successful! You can now read the e-book or collect your borrowed book.' });
      setSearchParams({}, { replace: true });
      fetchBookDetails();
      if (user && id) {
        axios.get(`${API_URL}/books/${id}/ebook-access`, { headers: authHeaders() })
          .then(({ data: d }) => d.success && setEbookAccess({ hasAccess: !!d.hasAccess }))
          .catch(() => {});
      }
    } else if (payment === 'failed') {
      setPaymentMessage({ type: 'error', text: 'Payment failed or was cancelled. Please try again.' });
      setSearchParams({}, { replace: true });
    } else if (payment === 'verify' && gateway === 'khalti' && pidx) {
      verifyKhaltiPayment(pidx);
    }
  }, [searchParams]);

  const verifyKhaltiPayment = async (pidx) => {
    const token = localStorage.getItem('token');
    if (!token) {
      setPaymentMessage({
        type: 'error',
        text: 'Sign in again to complete Khalti verification. Your session may have expired while you were on Khalti.'
      });
      setSearchParams({}, { replace: true });
      return;
    }
    setPaymentLoading(true);
    try {
      const { data } = await axios.post(`${API_URL}/purchase/verify-khalti`, { pidx }, {
        headers: authHeaders()
      });
      setSearchParams({}, { replace: true });
      if (data.success) {
        const purpose = data?.data?.purpose;
        const isBorrow = purpose === 'borrow';
        setPaymentMessage({
          type: 'success',
          text: isBorrow
            ? 'Borrow successful! You can now read/collect your book.'
            : 'Payment successful! Thank you for your purchase.'
        });
        fetchBookDetails();
        if (user && id) {
          axios.get(`${API_URL}/books/${id}/ebook-access`, { headers: authHeaders() })
            .then(({ data: d }) => d.success && setEbookAccess({ hasAccess: !!d.hasAccess }))
            .catch(() => {});
        }
      } else {
        setPaymentMessage({ type: 'error', text: data.message || 'Payment verification failed.' });
      }
    } catch (e) {
      setPaymentMessage({
        type: 'error',
        text: getApiErrorMessage(e, 'Verification failed. Please try again.')
      });
      setSearchParams({}, { replace: true });
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleJoinWaitlist = async () => {
    if (!id) return;
    if (!user || user.role === 'admin') return;
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setWaitlistLoading(true);
    setPaymentMessage(null);
    try {
      const { data } = await axios.post(`${API_URL}/reservations`, { bookId: id }, { headers: authHeaders() });
      if (data.success) {
        showToast(data.message || 'You are on the waitlist.', 'success');
        setPaymentMessage({ type: 'success', text: data.message || 'You will be notified when a copy is returned.' });
      }
    } catch (err) {
      setPaymentMessage({ type: 'error', text: getApiErrorMessage(err, 'Could not join waitlist.') });
    } finally {
      setWaitlistLoading(false);
    }
  };

  const openBorrowModal = (bookType = 'physical') => {
    if (!user) {
      navigate('/login');
      return;
    }
    if (!book) return;
    setPaymentMessage(null);
    setBorrowBookType(bookType);
    setBorrowForm({
      borrowerName: user?.name || '',
      borrowerEmail: user?.email || '',
      borrowerPhone: '',
      borrowerAddress: '',
      borrowerNotes: ''
    });
    setSelectedBook({ id: book._id, title: book.title, bookType: book.bookType === 'ebook' ? 'ebook' : bookType, isDonated: !!book.isDonated });
    setShowBorrowModal(true);
  };

  const closeBorrowModal = () => {
    setShowBorrowModal(false);
  };

  const handleBorrowSubmit = async (e) => {
    e.preventDefault();
    if (!id) return;
    const { borrowerName, borrowerEmail, borrowerPhone, borrowerAddress, borrowerNotes } = borrowForm;
    if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
      alert('Please fill in all required fields: Name, Email, Phone, and Address.');
      return;
    }
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        navigate('/login');
        return;
      }
      const { data } = await axios.post(`${API_URL}/borrow`, {
          bookId: id,
          bookType: borrowBookType,
          borrowerName: borrowerName.trim(),
          borrowerEmail: borrowerEmail.trim(),
          borrowerPhone: borrowerPhone.trim(),
          borrowerAddress: borrowerAddress.trim(),
          borrowerNotes: borrowerNotes?.trim() || ''
        }, {
          headers: authHeaders()
      });
      if (data.success) {
        alert(data.message || 'Book borrowed successfully!');
        setShowBorrowModal(false);
      } else {
        alert(data.message || 'Failed to borrow book');
      }
    } catch (err) {
      console.error('Borrow error:', err);
      alert('Failed to borrow book');
    }
  };

  const handleBorrowPayWithEsewa = async (e) => {
    e.preventDefault();
    if (!id) return;
    const { borrowerName, borrowerEmail, borrowerPhone, borrowerAddress, borrowerNotes } = borrowForm;
    if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
      alert('Please fill in all required fields: Name, Email, Phone, and Address.');
      return;
    }
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setPaymentLoading(true);
    try {
      const { data } = await axios.post(`${API_URL}/purchase/initiate-payment`, {
          bookId: id,
          gateway: 'esewa',
          purpose: 'borrow',
          borrowBookType,
          borrowerName: borrowerName.trim(),
          borrowerEmail: borrowerEmail.trim(),
          borrowerPhone: borrowerPhone.trim(),
          borrowerAddress: borrowerAddress.trim(),
          borrowerNotes: borrowerNotes?.trim() || ''
        }, {
          headers: authHeaders()
      });
      if (!data.success) {
        setPaymentMessage({ type: 'error', text: data?.message || 'Could not start payment.' });
        return;
      }
      if (data.gateway === 'esewa' && data.demo) {
        setPaymentMessage({ type: 'success', text: 'Borrow successful! You can now read/collect your book.' });
        setShowBorrowModal(false);
        fetchBookDetails();
        return;
      }
      if (data.gateway === 'esewa' && data.formAction && data.formParams) {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.formAction;
        form.target = '_self';
        Object.entries(data.formParams).forEach(([k, v]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        return;
      }
      setPaymentMessage({ type: 'error', text: 'Invalid response from server.' });
    } catch (err) {
      console.error('Borrow payment error:', err);
      setPaymentMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Could not start payment. Please try again.')
      });
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleBorrowPayWithKhalti = async (e) => {
    e.preventDefault();
    if (!id) return;
    const { borrowerName, borrowerEmail, borrowerPhone, borrowerAddress, borrowerNotes } = borrowForm;
    if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
      alert('Please fill in all required fields: Name, Email, Phone, and Address.');
      return;
    }

    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    setPaymentLoading(true);
    try {
      const { data } = await axios.post(`${API_URL}/purchase/initiate-payment`, {
          bookId: id,
          gateway: 'khalti',
          purpose: 'borrow',
          borrowBookType,
          borrowerName: borrowerName.trim(),
          borrowerEmail: borrowerEmail.trim(),
          borrowerPhone: borrowerPhone.trim(),
          borrowerAddress: borrowerAddress.trim(),
          borrowerNotes: borrowerNotes?.trim() || ''
        }, {
          headers: authHeaders()
      });
      if (!data.success) {
        setPaymentMessage({ type: 'error', text: data?.message || 'Could not start payment.' });
        return;
      }
      if (data.gateway === 'esewa' && data.demo) {
        setPaymentMessage({ type: 'success', text: 'Borrow successful! You can now read/collect your book.' });
        setShowBorrowModal(false);
        fetchBookDetails();
        return;
      }

      if (data.gateway === 'khalti' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }

      setPaymentMessage({ type: 'error', text: 'Invalid response from server.' });
    } catch (err) {
      console.error('Borrow payment error:', err);
      setPaymentMessage({
        type: 'error',
        text: getApiErrorMessage(err, 'Could not start payment. Please try again.')
      });
    } finally {
      setPaymentLoading(false);
    }
  };

  const handleBuyWithGateway = async (gateway, purchaseFormat) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    if (!id) {
      setPaymentMessage({ type: 'error', text: 'Book not found. Refresh the page.' });
      return;
    }
    if (!book) return;
    const fmt = purchaseFormat || defaultPurchaseFormat(book);
    setPaymentLoading(true);
    setPaymentMessage(null);
    try {
      const { data } = await axios.post(
        `${API_URL}/purchase/initiate-payment`,
        { bookId: id, gateway, purchaseFormat: fmt },
        { headers: authHeaders() }
      );
      if (!data.success) {
        setPaymentMessage({ type: 'error', text: data.message || 'Could not start payment.' });
        return;
      }
      if (data.gateway === 'esewa' && data.demo) {
        setPaymentMessage({ type: 'success', text: 'Payment successful! Thank you.' });
        fetchBookDetails();
        return;
      }
      if (data.gateway === 'esewa' && data.formAction && data.formParams) {
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.formAction;
        form.target = '_self';
        Object.entries(data.formParams).forEach(([k, v]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        return;
      }
      if (data.gateway === 'khalti' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setPaymentMessage({ type: 'error', text: 'Invalid response from server.' });
    } catch (e) {
      console.error('Payment initiate error:', e);
      const isNetwork = e?.message === 'Failed to fetch' || e?.name === 'TypeError';
      setPaymentMessage({
        type: 'error',
        text: isNetwork
          ? 'Cannot reach server. Check your connection and that the backend is running (e.g. port 3001).'
          : getApiErrorMessage(e, 'Could not start payment. Please try again.')
      });
    } finally {
      setPaymentLoading(false);
    }
  };

  const fetchBookDetails = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/books/${id}`);
      const data = await response.json();

      if (data.success) {
        setBook(data.data);
      } else {
        setError('Book not found');
      }
    } catch (error) {
      console.error('Error fetching book:', error);
      setError('Failed to load book details');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="book-details-loading">
        <div className="spinner-large"></div>
        <p>Loading book details...</p>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="book-details-error">
        <h2>Book Not Found</h2>
        <p>{error || 'The book you are looking for does not exist.'}</p>
        <button onClick={() => navigate(-1)} className="btn-back">Go Back</button>
      </div>
    );
  }

  return (
    <div className="book-details-page">
      <div className="book-details-container">
        <div className="book-details-header">
          <button onClick={() => navigate(-1)} className="btn-back">
            ← Back
          </button>
          {user?.role === 'admin' && (
            <div className="admin-actions">
              <button
                onClick={() => navigate(`/admin/dashboard`)}
                className="btn-admin-dashboard"
              >
                Admin Dashboard
              </button>
            </div>
          )}
        </div>

        <div className="book-details-content">
          <div className="book-cover-section">
            <img
              src={book.coverImage?.url || DEFAULT_BOOK_COVER}
              alt={book.title}
              className="book-cover-large"
              onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }}
            />
            <div className="book-status-badges">
              <span className={`status-badge status-${book.status}`}>
                {book.status}
              </span>
              {book.isApproved ? (
                <span className="status-badge status-approved">✓ Approved</span>
              ) : (
                <span className="status-badge status-pending">⏳ Pending</span>
              )}
            </div>
          </div>

          <div className="book-info-section">
            <h1 className="book-title-large">{book.title}</h1>
            <p className="book-author-large">by {book.author}</p>

            <div className="book-type-badges">
              <span className={`book-type-badge type-${(book.bookType || 'physical').toLowerCase()}`}>
                {(book.bookType || 'physical') === 'both' ? 'Physical + E-book' : (book.bookType || 'physical') === 'ebook' ? 'E-book' : 'Physical'}
              </span>
            </div>

            {/* Add to cart & Buy — always visible at top so you can see the option */}
            <div className="book-quick-actions">
              <h3 className="book-quick-actions-title">Get this book</h3>
              {user?.role === 'admin' ? (
                <div style={{
                  background: '#fff3cd',
                  border: '1px solid #ffc107',
                  borderRadius: '8px',
                  padding: '12px 16px',
                  marginBottom: '16px',
                  color: '#856404'
                }}>
                  <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>Admin Access</p>
                  <p style={{ margin: 0, fontSize: '0.9rem' }}>Admins cannot purchase or borrow books. This feature is only available for regular users.</p>
                </div>
              ) : (
                <>
                  <p className="purchase-hint-esewa" role="note">
                    After you choose a gateway, you sign in on <strong>that provider's site</strong> (eSewa or Khalti).
                    If eSewa shows reCAPTCHA quota or "service unavailable", that is on eSewa's side—try <strong>Khalti</strong>,
                    try again later, or use eSewa's official <strong>sandbox / test</strong> wallet from their developer docs.
                  </p>
                  {user ? (
                <>
                  {(canBuyPhysical(book) || canBuyEbook(book)) ? (
                    book.bookType === 'both' ? (
                      <div className="book-buy-format-grid">
                        {canBuyPhysical(book) && (
                          <div className="book-buy-format-card">
                            <h4>Physical copy</h4>
                            <p className="book-buy-format-price">Rs. 500 – Available to purchase</p>
                            <div className="book-buy-format-actions">
                              <button
                                type="button"
                                className="btn-add-to-cart-prominent btn-add-to-cart-with-icon"
                                onClick={() => {
                                  if (cart.some((i) => i.lineId === `${book._id}:physical`)) return;
                                  addToCart(book, 'physical');
                                  showToast('Physical copy added to cart', 'success');
                                }}
                                disabled={cart.some((i) => i.lineId === `${book._id}:physical`)}
                              >
                                {cart.some((i) => i.lineId === `${book._id}:physical`) ? '✓ In cart' : <><CartIcon width={18} height={18} className="btn-cart-icon" /> Add to cart</>}
                              </button>
                              <button
                                type="button"
                                className="btn-pay-online"
                                onClick={() => {
                                  setPayModalFormat('physical');
                                  setShowPayGatewayModal(true);
                                }}
                                disabled={paymentLoading}
                              >
                                Pay online
                              </button>
                            </div>
                          </div>
                        )}
                        {canBuyEbook(book) && (
                          <div className="book-buy-format-card">
                            <h4>E-book (PDF)</h4>
                            <p className="book-buy-format-price">Rs. 500 – Available as e-book</p>
                            <div className="book-buy-format-actions">
                              <button
                                type="button"
                                className="btn-add-to-cart-prominent btn-add-to-cart-with-icon"
                                onClick={() => {
                                  if (cart.some((i) => i.lineId === `${book._id}:ebook`)) return;
                                  addToCart(book, 'ebook');
                                  showToast('E-book added to cart', 'success');
                                }}
                                disabled={cart.some((i) => i.lineId === `${book._id}:ebook`)}
                              >
                                {cart.some((i) => i.lineId === `${book._id}:ebook`) ? '✓ In cart' : <><CartIcon width={18} height={18} className="btn-cart-icon" /> Add to cart</>}
                              </button>
                              <button
                                type="button"
                                className="btn-pay-online"
                                onClick={() => {
                                  setPayModalFormat('ebook');
                                  setShowPayGatewayModal(true);
                                }}
                                disabled={paymentLoading}
                              >
                                Pay online
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <p className="book-buy-format-price">Price: Rs. 500</p>
                        <button
                          type="button"
                          className="btn-add-to-cart-prominent btn-add-to-cart-with-icon"
                          onClick={() => {
                            const fmt = defaultPurchaseFormat(book);
                            if (cart.some((i) => i.lineId === `${book._id}:${fmt}`)) return;
                            addToCart(book, fmt);
                            showToast('Added to cart — open Cart in the nav to view', 'success');
                          }}
                          disabled={cart.some((i) => i.lineId === `${book._id}:${defaultPurchaseFormat(book)}`)}
                          title="Add to cart"
                        >
                          {cart.some((i) => i.lineId === `${book._id}:${defaultPurchaseFormat(book)}`) ? (
                            <>✓ In cart</>
                          ) : (
                            <><CartIcon width={18} height={18} className="btn-cart-icon" /> Add to cart</>
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn-pay-online"
                          onClick={() => {
                            setPayModalFormat(defaultPurchaseFormat(book));
                            setShowPayGatewayModal(true);
                          }}
                          disabled={paymentLoading}
                          title="Pay with eSewa or Khalti"
                        >
                          {paymentLoading ? '…' : 'Pay online'}
                        </button>
                      </>
                    )
                  ) : (
                    <p className="book-quick-actions-unavailable">
                      This book is not set for purchase. To show <strong>Add to cart</strong> and <strong>Pay with eSewa</strong>, set a price and enable &quot;For sale&quot; when editing the book.
                    </p>
                  )}
                </>
              ) : (
                <p className="book-quick-actions-login">
                  <button type="button" className="btn-login-to-buy" onClick={() => navigate('/login')}>
                    Log in to add to cart or buy
                  </button>
                </p>
              )}
                </>
              )}
            </div>

            {showPayGatewayModal && payModalFormat && book && (
              <div
                className="payment-gateway-modal-overlay"
                role="dialog"
                aria-modal="true"
                aria-labelledby="pay-gateway-title"
                onClick={() => setShowPayGatewayModal(false)}
              >
                <div className="payment-gateway-modal" onClick={(e) => e.stopPropagation()}>
                  <h3 id="pay-gateway-title">Choose payment method</h3>
                  <p className="payment-gateway-modal-amount">
                    Payment amount is set by the library and will be shown inside the payment gateway.
                  </p>
                  <p className="payment-gateway-modal-hint">You will be redirected to eSewa or Khalti to complete payment.</p>
                  <div className="payment-gateway-modal-actions">
                    <button
                      type="button"
                      className="btn-buy-esewa-prominent"
                      onClick={() => {
                        setShowPayGatewayModal(false);
                        handleBuyWithGateway('esewa', payModalFormat);
                      }}
                      disabled={paymentLoading}
                    >
                      {paymentLoading ? '…' : 'Pay with eSewa'}
                    </button>
                    <button
                      type="button"
                      className="btn-pay-logo btn-pay-khalti payment-gateway-modal-khalti"
                      onClick={() => {
                        setShowPayGatewayModal(false);
                        handleBuyWithGateway('khalti', payModalFormat);
                      }}
                      disabled={paymentLoading}
                    >
                      <span className="payment-logo-text">{paymentLoading ? '…' : 'Pay with Khalti'}</span>
                    </button>
                    <button
                      type="button"
                      className="btn-pay-gateway-cancel"
                      onClick={() => setShowPayGatewayModal(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="book-meta">
              <div className="meta-item">
                <span className="meta-label">Category:</span>
                <span className="meta-value">{book.category}</span>
              </div>
              {book.genre && (
                <div className="meta-item">
                  <span className="meta-label">Genre:</span>
                  <span className="meta-value">{book.genre}</span>
                </div>
              )}
              {book.publishedYear && (
                <div className="meta-item">
                  <span className="meta-label">Published:</span>
                  <span className="meta-value">{book.publishedYear}</span>
                </div>
              )}
              {book.publisher && (
                <div className="meta-item">
                  <span className="meta-label">Publisher:</span>
                  <span className="meta-value">{book.publisher}</span>
                </div>
              )}
              <div className="meta-item">
                <span className="meta-label">Language:</span>
                <span className="meta-value">{book.language || 'English'}</span>
              </div>
              {book.isbn && (
                <div className="meta-item">
                  <span className="meta-label">ISBN:</span>
                  <span className="meta-value">{book.isbn}</span>
                </div>
              )}
            </div>

            {book.description && (
              <div className="book-description">
                <h3>Description</h3>
                <p>{book.description}</p>
              </div>
            )}

            {/* E-book option: show when book is e-book or both, or when it has e-book content */}
            {(book.hasEbook || book.bookType === 'ebook' || book.bookType === 'both') && (
              <div className="book-ebook-section">
                <h3>📱 E-book (One-Time Access)</h3>
                {book.hasEbook ? (
                  <>
                    {user && ebookAccess && ebookAccess.hasAccess ? (
                      <div className="ebook-read-actions">
                        <p className="ebook-access-msg">You have one-time access to the full e-book (all pages). You can read it once after purchase.</p>
                        <button
                          type="button"
                          className="btn-read-ebook"
                          onClick={() => navigate(`/read/${id}`)}
                        >
                          Read full e-book (all pages)
                        </button>
                      </div>
                    ) : user && ebookAccess && !ebookAccess.hasAccess ? (
                      <div className="ebook-access-notice">
                        <p className="ebook-buy-hint">📌 <strong>E-book is separate from physical book.</strong> This is one-time access only. Pay below to get full e-book access and read all pages online.</p>
                        <p style={{ fontSize: '0.9rem', color: '#666', marginTop: '8px' }}>Note: Borrowing or buying a physical book does NOT include e-book access. These are separate purchases.</p>
                      </div>
                    ) : !user ? (
                      <p className="ebook-login-hint">
                        <button type="button" className="btn-login-to-buy" onClick={() => navigate('/login')}>
                          Log in to purchase e-book (one-time access)
                        </button>
                      </p>
                    ) : (
                      <p className="ebook-loading-hint">Checking access…</p>
                    )}
                  </>
                ) : (
                  <p className="ebook-buy-hint">This book is available as e-book. Set the e-book PDF URL when adding/editing the book to enable reading after purchase.</p>
                )}
              </div>
            )}

            {paymentMessage && (
              <div className={`payment-message payment-message-${paymentMessage.type}`}>
                {paymentMessage.text}
              </div>
            )}

            {/* Pricing & Sale Information */}
            <div className="book-pricing-section">
              <h3>💰 Pricing & Sales</h3>
              <div className="pricing-info">
                {book.isForSale ? (
                  <div className="pricing-item pricing-item-sale">
                    <span className="pricing-label">✓ Available for Sale</span>
                  </div>
                ) : (
                  <div className="pricing-item pricing-item-not-sale">
                    <span className="pricing-label">Not for Sale</span>
                  </div>
                )}
                
                {book.authorPaymentPerBook !== undefined && book.authorPaymentPerBook > 0 && (
                  <div className="pricing-item">
                    <span className="pricing-label">Author share applied</span>
                  </div>
                )}
              </div>
            </div>

            {/* Thrifting Information */}
            {book.isThrift && (
              <div className="book-thrift-section">
                <h3>♻️ Thrift Options</h3>
                <div className="thrift-info">
                  <div className="thrift-item">
                    <span className="thrift-label">✓ Available for Thrift</span>
                  </div>
                  {book.canBorrowThrift && (
                    <div className="thrift-item">
                      <span className="thrift-label">Borrowing:</span>
                      <span className="thrift-value">✓ Allowed</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="book-availability">
              <h3>Availability</h3>
              <div className="availability-info">
                <div className="availability-item">
                  <span className="availability-label">Total Copies:</span>
                  <span className="availability-value">{book.totalCopies || 0}</span>
                </div>
                <div className="availability-item">
                  <span className="availability-label">Available:</span>
                  <span className={`availability-value ${book.availableCopies > 0 ? 'available' : 'unavailable'}`}>
                    {book.availableCopies || 0}
                  </span>
                </div>
                {book.shelfLocation && (
                  <div className="availability-item">
                    <span className="availability-label">Shelf Location:</span>
                    <span className="availability-value">{book.shelfLocation}</span>
                  </div>
                )}
              </div>
            </div>

            {user && book.isApproved && (
              <div className="book-actions-detail">
                {user?.role === 'admin' ? (
                  <div style={{
                    background: '#fff3cd',
                    border: '1px solid #ffc107',
                    borderRadius: '8px',
                    padding: '12px 16px',
                    marginBottom: '16px',
                    color: '#856404'
                  }}>
                    <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>Admin Access</p>
                    <p style={{ margin: 0, fontSize: '0.9rem' }}>Admins cannot borrow or buy books. This feature is only available for regular users.</p>
                  </div>
                ) : (
                  <div className="book-main-action-row">
                    {/* Physical: Borrow or Buy button */}
                    {(book.bookType === 'physical' || book.bookType === 'both') && book.availableCopies > 0 && (
                      <button
                        type="button"
                        className="btn-action btn-borrow"
                        onClick={() => {
                          setPaymentMessage(null);
                          setShowBorrowOrBuyModal(true);
                        }}
                      >
                        📖 Borrow / Buy Book
                      </button>
                    )}
                    {(book.bookType === 'physical' || book.bookType === 'both') &&
                      (book.availableCopies || 0) === 0 && (
                      <button
                        type="button"
                        className="btn-action btn-waitlist"
                        onClick={handleJoinWaitlist}
                        disabled={waitlistLoading}
                        title="Get notified when another reader returns a copy"
                      >
                        {waitlistLoading ? '…' : '📋 Join waitlist'}
                      </button>
                    )}
                    {/* E-book: separate access button */}
                    {(book.bookType === 'ebook' || book.bookType === 'both') && book.hasEbook && (
                      ebookAccess?.hasAccess ? (
                        <button
                          type="button"
                          className="btn-action btn-borrow-ebook"
                          onClick={() => navigate(`/read/${id}`)}
                        >
                          📱 Read E-book
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn-action btn-borrow-ebook"
                          onClick={() => {
                            setPaymentMessage(null);
                            setPayModalFormat('ebook');
                            setShowPayGatewayModal(true);
                          }}
                        >
                          📱 E-book Access
                        </button>
                      )
                    )}
                  </div>
                )}
              </div>
            )}

            {book.uploadedBy && (
              <div className="book-upload-info">
                <h3>Upload Information</h3>
                <div className="upload-details">
                  <p><strong>Uploaded by:</strong> {book.uploadedBy.name || 'Unknown'}</p>
                  <p><strong>Role:</strong> {book.uploadedBy.role || 'user'}</p>
                  {book.uploadedBy.email && (
                    <p><strong>Email:</strong> {book.uploadedBy.email}</p>
                  )}
                </div>
              </div>
            )}

            <div className="book-statistics">
              <div className="stat-item">
                <span className="stat-label">Views:</span>
                <span className="stat-value">{book.views || 0}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Borrowed:</span>
                <span className="stat-value">{book.borrowCount || 0} times</span>
              </div>
              {book.createdAt && (
                <div className="stat-item">
                  <span className="stat-label">Added:</span>
                  <span className="stat-value">
                    {new Date(book.createdAt).toLocaleDateString()}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      {/* Borrow-or-Buy choice modal */}
      {showBorrowOrBuyModal && (
        <div className="borrow-modal-overlay" onClick={() => setShowBorrowOrBuyModal(false)}>
          <div className="borrow-modal borrow-or-buy-modal" onClick={(e) => e.stopPropagation()}>
            <div className="borrow-modal-header">
              <h2>📚 Borrow or Buy Physical Book?</h2>
              <p className="borrow-modal-subtitle">Choose how you'd like to get the physical copy of &quot;{book.title}&quot;</p>
              <p style={{ fontSize: '0.85rem', color: 'rgba(255, 255, 255, 0.9)', marginTop: '0.75rem' }}>📌 Note: E-book is sold separately and requires a separate purchase.</p>
              <button
                type="button"
                className="borrow-modal-close"
                onClick={() => setShowBorrowOrBuyModal(false)}
                aria-label="Close modal"
              >
                ×
              </button>
            </div>
            <div className="borrow-or-buy-options">
              <div className="borrow-or-buy-card">
                <div className="borrow-or-buy-icon">📖</div>
                <h3>Borrow Physical Book</h3>
                <p>{book.isDonated ? 'Borrow this donated copy for free. No payment is required.' : 'Borrow the physical book and return it after reading. Pay a small borrowing fee.'}</p>
                <p className="borrow-or-buy-fee">{book.isDonated ? '🎁 Free to borrow' : `💰 Fee: ${BORROW_FEE_NPR}`}</p>
                <button
                  type="button"
                  className="btn-action btn-borrow"
                  onClick={() => {
                    setShowBorrowOrBuyModal(false);
                    openBorrowModal('physical');
                  }}
                >
                  {book.isDonated ? 'Borrow Free' : 'Borrow Book'}
                </button>
              </div>
              <div className="borrow-or-buy-divider">or</div>
              <div className="borrow-or-buy-card">
                <div className="borrow-or-buy-icon">🛒</div>
                <h3>Buy Physical Book</h3>
                <p>Purchase the physical book and keep it forever. Pay the full book price.</p>
                {book.isForSale ? (
                  <p className="borrow-or-buy-fee">💳 Purchase option available</p>
                ) : (
                  <p className="borrow-or-buy-fee">📞 Contact library: {LIBRARY_CONTACT_NUMBER}</p>
                )}
                <button
                  type="button"
                  className="btn-action btn-purchase"
                  onClick={() => {
                    setShowBorrowOrBuyModal(false);
                    setPayModalFormat('physical');
                    setShowPayGatewayModal(true);
                  }}
                  disabled={!book.isForSale}
                >
                  Buy Book
                </button>
                {!book.isForSale && (
                  <p style={{ fontSize: '0.8rem', color: '#e85d04', marginTop: '0.5rem', fontWeight: '500', textAlign: 'center' }}>⚠️ Not currently available for sale</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {showBorrowModal && (
        <div className="borrow-modal-overlay" onClick={closeBorrowModal}>
          <div className="borrow-modal" onClick={(e) => e.stopPropagation()}>
            <div className="borrow-modal-header">
              <h2>📖 Borrow Physical Book</h2>
              <p className="borrow-modal-subtitle">
                Fill in your details, then pay to borrow &quot;{book.title}&quot; (physical copy)
              </p>
              <p style={{ fontSize: '0.85rem', color: '#666', marginTop: '6px' }}>📌 Note: Borrowing the physical book does NOT include e-book access. E-book must be purchased separately.</p>
              <button
                type="button"
                className="borrow-modal-close"
                onClick={closeBorrowModal}
                aria-label="Close"
              >
                ×
              </button>
            </div>
            {paymentMessage && paymentMessage.type === 'error' && (
              <div className="borrow-modal-error">{paymentMessage.text}</div>
            )}
            <form onSubmit={(e) => e.preventDefault()} className="borrow-form">
              <div className="form-group">
                <label htmlFor="borrowerName">Full Name *</label>
                <input
                  id="borrowerName"
                  type="text"
                  value={borrowForm.borrowerName}
                  onChange={(e) => setBorrowForm({ ...borrowForm, borrowerName: e.target.value })}
                  placeholder="Your full name"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="borrowerEmail">Email *</label>
                <input
                  id="borrowerEmail"
                  type="email"
                  value={borrowForm.borrowerEmail}
                  onChange={(e) => setBorrowForm({ ...borrowForm, borrowerEmail: e.target.value })}
                  placeholder="your@email.com"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="borrowerPhone">Phone Number *</label>
                <input
                  id="borrowerPhone"
                  type="tel"
                  value={borrowForm.borrowerPhone}
                  onChange={(e) => setBorrowForm({ ...borrowForm, borrowerPhone: e.target.value })}
                  placeholder="e.g. +977 98XXXXXXXX"
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="borrowerAddress">Address *</label>
                <textarea
                  id="borrowerAddress"
                  value={borrowForm.borrowerAddress}
                  onChange={(e) => setBorrowForm({ ...borrowForm, borrowerAddress: e.target.value })}
                  placeholder="Street, City, District"
                  rows={2}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="borrowerNotes">Notes (optional)</label>
                <textarea
                  id="borrowerNotes"
                  value={borrowForm.borrowerNotes}
                  onChange={(e) => setBorrowForm({ ...borrowForm, borrowerNotes: e.target.value })}
                  placeholder="Any special requests or pickup preferences"
                  rows={2}
                />
              </div>
              <p className="borrow-form-payment-note">
                {selectedBook?.isDonated ?
                  'This donated book is free to borrow. Fill in your details and confirm to borrow it.' :
                  'Payment required to borrow the physical book. After payment, you can collect your book. Pay with eSewa or Khalti, or cancel.'
                }
              </p>
              <div className="borrow-form-actions">
                <button type="button" className="btn-cancel" onClick={closeBorrowModal}>
                  Cancel
                </button>
                {selectedBook?.isDonated ? (
                  <button
                    type="button"
                    className="btn-action btn-borrow-free-confirm"
                    onClick={handleBorrowSubmit}
                    disabled={paymentLoading}
                  >
                    {paymentLoading ? 'Processing…' : 'Borrow Free'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn-pay-logo btn-pay-esewa borrow-esewa-btn"
                      onClick={handleBorrowPayWithEsewa}
                      disabled={paymentLoading}
                      title="Pay to borrow the physical book"
                    >
                      <img src="/images/esewa-logo.svg" alt="eSewa" className="payment-logo" />
                      <span className="payment-logo-text">
                        PAY VIA eSewa: {BORROW_FEE_NPR} — Borrow Physical Book
                      </span>
                    </button>
                    <button
                      type="button"
                      className="btn-pay-logo btn-pay-khalti borrow-khalti-btn"
                      onClick={handleBorrowPayWithKhalti}
                      disabled={paymentLoading}
                      title="Pay to borrow the physical book"
                    >
                      <span className="payment-logo-text">
                        PAY VIA Khalti: {BORROW_FEE_NPR} — Borrow Physical Book
                      </span>
                    </button>
                  </>
                )}
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookDetailsPage;
