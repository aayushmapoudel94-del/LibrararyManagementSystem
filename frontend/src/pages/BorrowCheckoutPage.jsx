import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axios from 'axios';
import { showToast } from '../components/Toast.jsx';
import './BorrowCheckoutPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';
const BORROW_FEE = Number(import.meta.env.VITE_BORROW_FEE_NPR) || 100;

const BorrowCheckoutPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  
  const bookId = searchParams.get('bookId');
  
  const [book, setBook] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [borrowForm, setBorrowForm] = useState({
    borrowerName: '',
    borrowerEmail: '',
    borrowerPhone: '',
    borrowerAddress: '',
    borrowerNotes: ''
  });
  const [paymentMethod, setPaymentMethod] = useState('esewa');
  const isDonatedBook = book?.isDonated;

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    
    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      setUser(parsedUser);
      
      // Prefill form with user data
      setBorrowForm(prev => ({
        ...prev,
        borrowerName: parsedUser.name || '',
        borrowerEmail: parsedUser.email || ''
      }));
      
      if (bookId) {
        fetchBookDetails();
      } else {
        showToast('Invalid borrow parameters', 'error');
        navigate('/');
      }
    } catch {
      navigate('/login');
    }
  }, [bookId, navigate]);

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

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setBorrowForm(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const validateForm = () => {
    if (!borrowForm.borrowerName.trim()) {
      showToast('Please enter your name', 'error');
      return false;
    }
    if (!borrowForm.borrowerEmail.trim()) {
      showToast('Please enter your email', 'error');
      return false;
    }
    if (!borrowForm.borrowerPhone.trim()) {
      showToast('Please enter your phone number', 'error');
      return false;
    }
    if (!borrowForm.borrowerAddress.trim()) {
      showToast('Please enter your address', 'error');
      return false;
    }
    return true;
  };

  const handleBorrow = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;

    setProcessing(true);

    try {
      const token = localStorage.getItem('token');

      if (isDonatedBook) {
        const response = await axios.post(`${API_URL}/borrow`, {
          bookId,
          bookType: 'physical',
          ...borrowForm
        }, {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (response.data.success) {
          showToast(response.data.message || 'Borrow successful! Enjoy your donated book.', 'success');
          navigate('/dashboard');
        } else {
          showToast(response.data.message || 'Failed to borrow donated book', 'error');
        }
        return;
      }

      const payload = {
        bookId,
        gateway: paymentMethod,
        purpose: 'borrow',
        borrowBookType: 'physical',
        borrowerName: borrowForm.borrowerName.trim(),
        borrowerEmail: borrowForm.borrowerEmail.trim(),
        borrowerPhone: borrowForm.borrowerPhone.trim(),
        borrowerAddress: borrowForm.borrowerAddress.trim(),
        borrowerNotes: borrowForm.borrowerNotes?.trim() || ''
      };

      const response = await axios.post(`${API_URL}/purchase/initiate-payment`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!response.data.success) {
        showToast(response.data.message || 'Failed to start borrow payment', 'error');
        setProcessing(false);
        return;
      }

      if (paymentMethod === 'esewa') {
        if (response.data.formAction && response.data.formParams) {
          const form = document.createElement('form');
          form.method = 'POST';
          form.action = response.data.formAction;
          form.target = '_self';
          Object.entries(response.data.formParams).forEach(([key, value]) => {
            const input = document.createElement('input');
            input.type = 'hidden';
            input.name = key;
            input.value = String(value);
            form.appendChild(input);
          });
          document.body.appendChild(form);
          form.submit();
          return;
        }
        showToast('Failed to initialize eSewa payment', 'error');
      } else if (paymentMethod === 'khalti') {
        if (response.data.paymentUrl) {
          window.location.href = response.data.paymentUrl;
          return;
        }
        showToast('Failed to initialize Khalti payment', 'error');
      }
      setProcessing(false);
    } catch (error) {
      showToast(error.response?.data?.message || 'Borrow payment failed', 'error');
      setProcessing(false);
    }
  };

  if (loading) {
    return (
      <div className="borrow-checkout-loading">
        <div className="spinner"></div>
        <p>Loading borrow checkout...</p>
      </div>
    );
  }

  return (
    <div className="borrow-checkout-container">
      <div className="borrow-checkout-card">
        <h1>📚 Borrow Book</h1>
        
        {book && (
          <div className="borrow-summary">
            <div className="book-section">
              <img 
                src={book.coverImage?.url || '/default-book-cover.jpg'} 
                alt={book.title}
                className="book-cover"
              />
              <div className="book-info">
                <h2>{book.title}</h2>
                <p className="author">by {book.author}</p>
              </div>
            </div>

            <div className="fee-section">
              <h3>Borrow Fee</h3>
              {isDonatedBook ? (
                <div className="fee-breakdown">
                  <div className="fee-row">
                    <span>Donated book</span>
                    <span className="amount">Free</span>
                  </div>
                  <div className="fee-row total">
                    <span><strong>Total:</strong></span>
                    <span className="amount"><strong>0.00</strong></span>
                  </div>
                </div>
              ) : (
                <div className="fee-breakdown">
                  <div className="fee-row">
                    <span>Borrow Fee:</span>
                    <span className="amount">{BORROW_FEE.toFixed(2)}</span>
                  </div>
                  <div className="fee-row">
                    <span>Processing Fee (10%):</span>
                    <span className="amount">{(BORROW_FEE * 0.1).toFixed(2)}</span>
                  </div>
                  <div className="fee-row total">
                    <span><strong>Total:</strong></span>
                    <span className="amount"><strong>{(BORROW_FEE * 1.1).toFixed(2)}</strong></span>
                  </div>
                </div>
              )}
              <p className="borrow-duration">📅 Borrow for 14 days</p>
            </div>
          </div>
        )}

        <form onSubmit={handleBorrow} className="borrow-form">
          <div className="form-section">
            <h3>Borrower Information</h3>
            
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                name="borrowerName"
                value={borrowForm.borrowerName}
                onChange={handleInputChange}
                placeholder="Enter your full name"
                required
              />
            </div>

            <div className="form-group">
              <label>Email Address *</label>
              <input
                type="email"
                name="borrowerEmail"
                value={borrowForm.borrowerEmail}
                onChange={handleInputChange}
                placeholder="Enter your email"
                required
              />
            </div>

            <div className="form-group">
              <label>Phone Number *</label>
              <input
                type="tel"
                name="borrowerPhone"
                value={borrowForm.borrowerPhone}
                onChange={handleInputChange}
                placeholder="Enter your phone number"
                required
              />
            </div>

            <div className="form-group">
              <label>Delivery Address *</label>
              <textarea
                name="borrowerAddress"
                value={borrowForm.borrowerAddress}
                onChange={handleInputChange}
                placeholder="Enter your delivery address"
                rows="3"
                required
              />
            </div>

            <div className="form-group">
              <label>Special Notes (Optional)</label>
              <textarea
                name="borrowerNotes"
                value={borrowForm.borrowerNotes}
                onChange={handleInputChange}
                placeholder="Any special requests or notes?"
                rows="2"
              />
            </div>
          </div>

          <div className="payment-section">
            {isDonatedBook ? (
              <>
                <h3>Donated Book</h3>
                <p className="payment-note">This donated book is free to borrow. No payment is required.</p>
              </>
            ) : (
              <>
                <h3>Payment Method</h3>
                <div className="payment-options">
                  <label className="payment-option">
                    <input
                      type="radio"
                      name="payment"
                      value="esewa"
                      checked={paymentMethod === 'esewa'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="option-label">eSewa 💳</span>
                  </label>
                  <label className="payment-option">
                    <input
                      type="radio"
                      name="payment"
                      value="khalti"
                      checked={paymentMethod === 'khalti'}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <span className="option-label">Khalti 📱</span>
                  </label>
                </div>
              </>
            )}
          </div>

          <div className="terms">
            <input type="checkbox" required />
            <label>I agree to the borrow terms and conditions (14-day borrow period)</label>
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
              className="btn btn-borrow"
              disabled={processing}
            >
              {processing ? 'Processing...' : isDonatedBook ? 'Borrow Free' : `Pay & Borrow ${(BORROW_FEE * 1.1).toFixed(2)}`}
            </button>
          </div>
        </form>

        <div className="security-notice">
          🔒 Payment is secure | 📦 Free delivery | 📚 14-day borrow period
        </div>
      </div>
    </div>
  );
};

export default BorrowCheckoutPage;
