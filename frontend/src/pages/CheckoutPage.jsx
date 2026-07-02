import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { showToast } from '../components/Toast.jsx';
import './CheckoutPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';

const PAYMENT_METHODS = {
  ESEWA: 'esewa',
  KHALTI: 'khalti'
};

const CheckoutPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const bookId = searchParams.get('bookId');
  const type = searchParams.get('type'); // 'buy' or 'thrift'
  
  const [book, setBook] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS.ESEWA);
  const [processing, setProcessing] = useState(false);
  const [format, setFormat] = useState('physical');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      setUser(JSON.parse(userData));
      if (bookId && type) {
        fetchBookDetails();
      } else {
        showToast('Invalid checkout parameters', 'error');
        navigate('/');
      }
    } catch {
      navigate('/login');
    }
  }, [bookId, type, navigate]);

  const fetchBookDetails = async () => {
    try {
      const token = localStorage.getItem('token');
      const { data } = await axios.get(`${API_URL}/books/${bookId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (data.success) {
        setBook(data.data);
      }
    } catch (error) {
      showToast('Failed to load book details', 'error');
      navigate('/');
    } finally {
      setLoading(false);
    }
  };

  const calculatePrice = () => {
    if (!book) return 0;
    if (type === 'thrift') return book.thriftPrice || 50;
    return book.price || 0;
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setProcessing(true);

    try {
      const token = localStorage.getItem('token');
      const price = calculatePrice();

      if (paymentMethod === PAYMENT_METHODS.ESEWA) {
        handleEsewaPayment(price, token);
      } else if (paymentMethod === PAYMENT_METHODS.KHALTI) {
        handleKhaltiPayment(price, token);
      }
    } catch (error) {
      showToast(error.message || 'Payment failed', 'error');
      setProcessing(false);
    }
  };

  const handleEsewaPayment = async (price, token) => {
    try {
      const response = await axios.post(`${API_URL}/purchase/esewa-payment`, {
        bookId,
        purpose: type === 'buy' ? 'purchase' : 'purchase',
        purchaseFormat: format,
        amount: Math.round(price * 1.1) // Add 10% processing fee
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success && response.data.esewaUrl) {
        // Redirect to eSewa payment gateway
        window.location.href = response.data.esewaUrl;
      } else {
        showToast('Failed to initialize eSewa payment', 'error');
        setProcessing(false);
      }
    } catch (error) {
      showToast(error.response?.data?.message || 'eSewa payment failed', 'error');
      setProcessing(false);
    }
  };

  const handleKhaltiPayment = async (price, token) => {
    try {
      const response = await axios.post(`${API_URL}/purchase/khalti-payment`, {
        bookId,
        purpose: type === 'buy' ? 'purchase' : 'purchase',
        purchaseFormat: format,
        amount: Math.round(price * 100) // Khalti uses paisa
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success && response.data.khaltiCheckout) {
        // Initialize Khalti checkout
        if (window.KhaltiCheckout) {
          const checkout = new window.KhaltiCheckout({
            publicKey: import.meta.env.VITE_KHALTI_PUBLIC_KEY || '',
            pidx: response.data.pidx,
            amount: Math.round(price * 100),
            productName: book.title,
            productUrl: `${window.location.origin}/book/${bookId}`,
            eventHandler: {
              onSuccess: (payload) => {
                verifyKhaltiPayment(payload.pidx, token);
              },
              onError: (error) => {
                showToast('Payment cancelled', 'error');
                setProcessing(false);
              },
              onClose: () => {
                setProcessing(false);
              }
            }
          });
          checkout.show();
        }
      }
    } catch (error) {
      showToast(error.response?.data?.message || 'Khalti payment failed', 'error');
      setProcessing(false);
    }
  };

  const verifyKhaltiPayment = async (pidx, token) => {
    try {
      const response = await axios.post(`${API_URL}/purchase/khalti-verify`, {
        pidx,
        bookId,
        purpose: type === 'buy' ? 'purchase' : 'purchase'
      }, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.data.success) {
        showToast('Payment successful!', 'success');
        setTimeout(() => {
          navigate('/dashboard');
        }, 2000);
      }
    } catch (error) {
      showToast(error.response?.data?.message || 'Payment verification failed', 'error');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="checkout-loading">
        <div className="spinner"></div>
        <p>Loading checkout...</p>
      </div>
    );
  }

  const price = calculatePrice();
  const typeLabel = type === 'thrift' ? ' Thrift Book' : type === 'borrow' ? ' Borrow Book' : ' Buy Book';

  return (
    <div className="checkout-container">
      <div className="checkout-card">
        <h1>{typeLabel}</h1>
        
        {book && (
          <div className="checkout-summary">
            <div className="book-info">
              <img 
                src={book.coverImage?.url || '/default-book-cover.jpg'} 
                alt={book.title}
                className="book-cover"
              />
              <div className="book-details">
                <h2>{book.title}</h2>
                <p className="author">by {book.author}</p>
                <p className="description">{book.description?.substring(0, 100)}...</p>
              </div>
            </div>

            <div className="price-section">
              <div className="price-row">
                <span className="label">Base Price:</span>
                <span className="value">{price.toFixed(2)}</span>
              </div>
              <div className="price-row fee">
                <span className="label">Processing Fee (10%):</span>
                <span className="value">{(price * 0.1).toFixed(2)}</span>
              </div>
              <div className="price-row total">
                <span className="label">Total Amount:</span>
                <span className="value">{(price * 1.1).toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handlePayment} className="checkout-form">
          <div className="form-group">
            <label>Payment Method</label>
            <div className="payment-options">
              <label className="payment-option">
                <input
                  type="radio"
                  name="payment"
                  value={PAYMENT_METHODS.ESEWA}
                  checked={paymentMethod === PAYMENT_METHODS.ESEWA}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                <span className="radio-label">
                  eSewa <span className="icon">💳</span>
                </span>
              </label>
              <label className="payment-option">
                <input
                  type="radio"
                  name="payment"
                  value={PAYMENT_METHODS.KHALTI}
                  checked={paymentMethod === PAYMENT_METHODS.KHALTI}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                />
                <span className="radio-label">
                  Khalti <span className="icon">📱</span>
                </span>
              </label>
            </div>
          </div>

          <div className="form-group">
            <label>User Details</label>
            <div className="user-info">
              <p><strong>Name:</strong> {user?.name || 'N/A'}</p>
              <p><strong>Email:</strong> {user?.email || 'N/A'}</p>
            </div>
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="btn btn-cancel"
              disabled={processing}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-pay"
              disabled={processing}
            >
              {processing ? 'Processing...' : `Pay ${(price * 1.1).toFixed(2)}`}
            </button>
          </div>
        </form>

        <div className="security-notice">
          🔒 Your payment is secure and encrypted. We never store your card details.
        </div>
      </div>
    </div>
  );
};

export default CheckoutPage;
