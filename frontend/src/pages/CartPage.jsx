import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { useCart } from '../context/CartContext.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import './CartPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const CartPage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { cart, cartTotal, removeFromCart, clearCart } = useCart();
  const [paymentLoading, setPaymentLoading] = useState(false);
  const [paymentMessage, setPaymentMessage] = useState(null);
  const userData = localStorage.getItem('user');
  const user = userData ? JSON.parse(userData) : null;
  const token = localStorage.getItem('token');

  useEffect(() => {
    const payment = searchParams.get('payment');
    const gateway = searchParams.get('gateway');
    const pidx = searchParams.get('pidx');
    if (payment === 'success') {
      const text = 'Payment successful! Your books are in My Library — open any title to read.';
      setPaymentMessage({ type: 'success', text });
      clearCart();
      setSearchParams({}, { replace: true });
    } else if (payment === 'failed') {
      const text = 'Payment failed or was cancelled. You were not charged. Try checkout again when ready.';
      setPaymentMessage({ type: 'error', text });
      setSearchParams({}, { replace: true });
    } else if (payment === 'verify' && gateway === 'khalti' && pidx && token) {
      (async () => {
        setPaymentLoading(true);
        try {
          const res = await fetch(`${API_URL}/purchase/verify-khalti`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ pidx })
          });
          const data = await res.json();
          setSearchParams({}, { replace: true });
          if (data.success) {
            setPaymentMessage({
              type: 'success',
              text: 'Payment successful! Your books are in My Library — open any title to read.'
            });
            clearCart();
          } else {
            setPaymentMessage({ type: 'error', text: data.message || 'Payment verification failed.' });
          }
        } catch (e) {
          setPaymentMessage({ type: 'error', text: 'Verification failed. Please try again.' });
          setSearchParams({}, { replace: true });
        } finally {
          setPaymentLoading(false);
        }
      })();
    }
  }, [searchParams, clearCart, setSearchParams, token]);

  if (!token || !user) {
    navigate('/login');
    return null;
  }

  // Admins cannot use cart or purchase
  if (user?.role === 'admin') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5' }}>
        <div style={{ textAlign: 'center', padding: '40px', backgroundColor: 'white', borderRadius: '8px', boxShadow: '0 2px 8px rgba(0,0,0,0.1)', maxWidth: '500px' }}>
          <h2 style={{ color: '#c2410c', marginBottom: '16px' }}>Admin Access Restricted</h2>
          <p style={{ color: '#666', marginBottom: '24px', fontSize: '1.05rem' }}>
            Admins cannot purchase or borrow books. This feature is only available for regular users.
          </p>
          <button
            onClick={() => navigate('/admin/dashboard')}
            style={{
              padding: '10px 24px',
              backgroundColor: '#1a1f3a',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              fontSize: '1rem'
            }}
          >
            Back to Admin Dashboard
          </button>
        </div>
      </div>
    );
  }

  const submitCartGateway = async (gateway) => {
    if (cart.length === 0) return;
    setPaymentLoading(true);
    setPaymentMessage(null);
    try {
      const res = await fetch(`${API_URL}/purchase/initiate-cart-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          gateway,
          cart: cart.map((i) => ({
            bookId: i.bookId,
            price: i.price,
            purchaseFormat: i.purchaseFormat
          }))
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPaymentMessage({ type: 'error', text: data?.message || 'Could not start payment.' });
        return;
      }
      if (gateway === 'esewa' && data.demo) {
        setPaymentMessage({ type: 'success', text: 'Payment successful! Your books are in My Library — open any title to read.' });
        clearCart();
        setSearchParams({}, { replace: true });
        return;
      }
      if (gateway === 'esewa' && data.formAction && data.formParams) {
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
      if (gateway === 'khalti' && data.paymentUrl) {
        window.location.href = data.paymentUrl;
        return;
      }
      setPaymentMessage({ type: 'error', text: 'Invalid response from server.' });
    } catch (e) {
      setPaymentMessage({ type: 'error', text: e?.message || 'Something went wrong.' });
    } finally {
      setPaymentLoading(false);
    }
  };

  return (
    <div className="cart-page">
      <SiteNav isGuest={false} user={user} />
      <main className="cart-main">
        <h1>Cart</h1>
        {paymentMessage && (
          <div className={`cart-payment-message cart-payment-message-${paymentMessage.type}`}>
            {paymentMessage.text}
          </div>
        )}
        {cart.length === 0 ? (
          <div className="cart-empty">
            <p>Your cart is empty.</p>
            <Link to="/browse" className="cart-browse-btn">Browse books</Link>
          </div>
        ) : (
          <>
            <ul className="cart-list">
              {cart.map((item) => (
                <li key={item.lineId || item.bookId} className="cart-item">
                  <img
                    src={item.coverUrl || DEFAULT_BOOK_COVER}
                    alt=""
                    className="cart-item-cover"
                    onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }}
                  />
                  <div className="cart-item-info">
                    <h3>{item.title}</h3>
                    {item.author && <p>{item.author}</p>}
                    <p className="cart-item-price">{item.price?.toLocaleString()}</p>
                  </div>
                  <div className="cart-item-actions">
                    <button type="button" className="btn-cart-buy" onClick={() => navigate(`/books/${item.bookId}`)}>
                      Buy now
                    </button>
                    <button type="button" className="btn-cart-remove" onClick={() => removeFromCart(item.lineId || item.bookId)}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="cart-summary">
              <p className="cart-total">Total: {cartTotal.toLocaleString()}</p>
              <p className="cart-payment-gateway-note">Choose eSewa or Khalti to pay securely.</p>
              <div className="cart-summary-actions cart-gateway-buttons">
                <button
                  type="button"
                  className="btn-cart-checkout-esewa"
                  onClick={() => submitCartGateway('esewa')}
                  disabled={paymentLoading}
                  title="Pay with eSewa"
                >
                  {paymentLoading ? 'Redirecting…' : 'Pay with eSewa'}
                </button>
                <button
                  type="button"
                  className="btn-cart-checkout-khalti"
                  onClick={() => submitCartGateway('khalti')}
                  disabled={paymentLoading}
                  title="Pay with Khalti"
                >
                  {paymentLoading ? 'Redirecting…' : 'Pay with Khalti'}
                </button>
                <button type="button" className="btn-cart-clear" onClick={clearCart}>
                  Clear cart
                </button>
              </div>
            </div>
            <p className="cart-checkout-hint">Go to each book’s page to get e-book (PDF) access. Open My Library or the book page to read.</p>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
};

export default CartPage;

