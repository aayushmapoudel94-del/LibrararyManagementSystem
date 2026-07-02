import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { showToast } from '../components/Toast.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import './HomePage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';
const FIXED_THRIFT_PRICE = 50;

const ThriftBooksPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionBookId, setActionBookId] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      setUser(JSON.parse(userData));
      fetchThriftBooks();
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  const fetchThriftBooks = async () => {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/thrift/books`);
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Failed to load thrift books');
      setBooks(data.data || []);
    } catch (error) {
      showToast(error.message || 'Failed to load thrift books', 'error');
      setBooks([]);
    } finally {
      setLoading(false);
    }
  };

  const handleThriftAction = async (bookId, action) => {
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }

    try {
      setActionBookId(bookId);
      const res = await fetch(`${API_URL}/thrift`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          bookId,
          action
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to buy thrift book');
      }

      showToast(
        action === 'purchased'
          ? 'Thrift book purchased successfully for 50!'
          : 'Thrift book borrowed successfully!',
        'success'
      );
      fetchThriftBooks();
    } catch (error) {
      showToast(error.message || 'Failed to process thrift action', 'error');
    } finally {
      setActionBookId('');
    }
  };

  return (
    <div className="home-page">
      <SiteNav isGuest={false} user={user} />

      <section className="featured-books browse-books-section">
        <div className="section-header">
          <h2>Thrift Books</h2>
          <p className="browse-subtitle">
            Admin-added thrift books. Fixed price: {FIXED_THRIFT_PRICE}.
          </p>
        </div>

        {loading ? (
          <div className="loading-books">
            <div className="spinner" />
            <p>Loading thrift books...</p>
          </div>
        ) : books.length === 0 ? (
          <div className="no-books">
            <p>No thrift books available right now.</p>
          </div>
        ) : (
          <div className="books-grid">
            {books.map((book) => (
              <div key={book._id} className="book-card">
                <div className="book-cover-image">
                  <img
                    src={book.coverImage?.url || DEFAULT_BOOK_COVER}
                    alt={book.title}
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = DEFAULT_BOOK_COVER;
                    }}
                  />
                </div>
                <h4 className="book-title">{book.title}</h4>
                <p className="book-author">by {book.author}</p>
                <p className="book-category">{book.category}</p>
                {book.genre && <p className="book-genre">Genre: {book.genre}</p>}
                <div className="book-badges">
                  <span className="badge-thrift">♻️ Thrift</span>
                  <span className="badge-sale">{FIXED_THRIFT_PRICE}</span>
                </div>
                <div className="book-actions">
                  <button
                    className="btn-borrow"
                    onClick={() => handleThriftAction(book._id, 'purchased')}
                    disabled={actionBookId === book._id || book.availableCopies <= 0}
                  >
                    {actionBookId === book._id ? 'Please wait...' : 'Buy Thrift Book (50)'}
                  </button>
                  {book.canBorrowThrift && (
                    <button
                      className="btn-upload"
                      onClick={() => handleThriftAction(book._id, 'borrowed')}
                      disabled={actionBookId === book._id || book.availableCopies <= 0}
                    >
                      Borrow Thrift Book
                    </button>
                  )}
                  <button
                    className="btn-read-ebook"
                    onClick={() => navigate(`/books/${book._id}`)}
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <SiteFooter />
    </div>
  );
};

export default ThriftBooksPage;
