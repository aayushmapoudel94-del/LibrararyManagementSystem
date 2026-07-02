import React from 'react';
import { useNavigate } from 'react-router-dom';
import { showToast } from './Toast.jsx';

const BookActionButtons = ({ book, isThrift = false }) => {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const handleBuy = () => {
    if (!user._id) {
      showToast('Please login to buy books', 'error');
      navigate('/login');
      return;
    }
    navigate(`/checkout?bookId=${book._id}&type=buy`);
  };

  const handleBorrow = () => {
    if (!user._id) {
      showToast('Please login to borrow books', 'error');
      navigate('/login');
      return;
    }
    navigate(`/borrow-checkout?bookId=${book._id}`);
  };

  const handleThriftBuy = () => {
    if (!user._id) {
      showToast('Please login to buy thrift books', 'error');
      navigate('/login');
      return;
    }
    navigate(`/checkout?bookId=${book._id}&type=thrift`);
  };

  return (
    <div className="book-action-buttons" style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '20px' }}>
      {isThrift ? (
        <button
          onClick={handleThriftBuy}
          style={{
            flex: 1,
            minWidth: '150px',
            padding: '12px 20px',
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontSize: '15px',
            fontWeight: '600',
            cursor: 'pointer',
            transition: 'transform 0.2s, box-shadow 0.2s'
          }}
          onMouseEnter={(e) => {
            e.target.style.transform = 'translateY(-2px)';
            e.target.style.boxShadow = '0 10px 20px rgba(102, 126, 234, 0.3)';
          }}
          onMouseLeave={(e) => {
            e.target.style.transform = 'translateY(0)';
            e.target.style.boxShadow = 'none';
          }}
        >
          🛍️ Buy Thrift
        </button>
      ) : (
        <>
          {book.isForSale && (
            <button
              onClick={handleBuy}
              style={{
                flex: 1,
                minWidth: '150px',
                padding: '12px 20px',
                background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '15px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 10px 20px rgba(102, 126, 234, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = 'none';
              }}
            >
              Buy Now
            </button>
          )}

          {!book.isForSale && !book.isThrift && (
            <button
              onClick={handleBorrow}
              style={{
                flex: 1,
                minWidth: '150px',
                padding: '12px 20px',
                background: 'linear-gradient(135deg, #4CAF50 0%, #45a049 100%)',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '15px',
                fontWeight: '600',
                cursor: 'pointer',
                transition: 'transform 0.2s, box-shadow 0.2s'
              }}
              onMouseEnter={(e) => {
                e.target.style.transform = 'translateY(-2px)';
                e.target.style.boxShadow = '0 10px 20px rgba(76, 175, 80, 0.3)';
              }}
              onMouseLeave={(e) => {
                e.target.style.transform = 'translateY(0)';
                e.target.style.boxShadow = 'none';
              }}
            >
              📚 Borrow Free
            </button>
          )}
        </>
      )}
    </div>
  );
};

export default BookActionButtons;
