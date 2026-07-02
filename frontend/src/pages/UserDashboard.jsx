import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import { removeContinueReading } from '../utils/continueReading.js';
import './UserDashboard.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const UserDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [borrowed, setBorrowed] = useState([]);
  const [purchased, setPurchased] = useState([]);
  const [myRatings, setMyRatings] = useState({}); // { bookId: { rating } }
  const [loading, setLoading] = useState(true);
  const [returningId, setReturningId] = useState(null);
  const [ratingBookId, setRatingBookId] = useState(null); // loading state for which book is submitting rating
  const [message, setMessage] = useState(null);
  const [waitlist, setWaitlist] = useState([]);
  const [waitlistCancelId, setWaitlistCancelId] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      
      // Admins cannot access user dashboard
      if (parsedUser.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      
      setUser(parsedUser);
      fetchMyLibrary();
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  const fetchMyLibrary = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [borrowRes, purchaseRes, ratingsRes] = await Promise.all([
        fetch(`${API_URL}/borrow/my-books`, { headers }),
        fetch(`${API_URL}/purchase/my-purchases`, { headers }),
        fetch(`${API_URL}/ratings/my`, { headers })
      ]);

      const borrowData = await borrowRes.json();
      const purchaseData = await purchaseRes.json();
      const ratingsData = await ratingsRes.json();

      let waitData = { success: false, data: [] };
      try {
        const waitRes = await fetch(`${API_URL}/reservations/my`, { headers });
        waitData = await waitRes.json();
      } catch (e) {
        console.warn('Could not load waitlist:', e);
      }

      if (borrowData.success) setBorrowed(borrowData.data || []);
      if (purchaseData.success) setPurchased(purchaseData.data || []);
      if (ratingsData.success && ratingsData.data) setMyRatings(ratingsData.data);
      if (waitData.success) setWaitlist(waitData.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRateBook = async (bookId, rating) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setRatingBookId(bookId);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/ratings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ bookId, rating })
      });
      const data = await res.json();
      if (data.success) {
        setMyRatings((prev) => ({ ...prev, [bookId]: { rating: data.data.rating } }));
        setMessage({ type: 'success', text: 'Rating saved!' });
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to save rating.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Failed to save rating.' });
    } finally {
      setRatingBookId(null);
    }
  };

  const handleReturnBook = async (borrowId, book) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setReturningId(borrowId);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/borrow/${borrowId}/return`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        if (book?._id) removeContinueReading(book._id);
        await fetchMyLibrary();
        if (book?._id) {
          navigate(`/return-review/${book._id}`, {
            state: {
              title: book.title,
              author: book.author,
              coverUrl: book.coverImage?.url
            }
          });
        } else {
          setMessage({ type: 'success', text: 'Book returned successfully.' });
          setTimeout(() => setMessage(null), 4000);
        }
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to return book.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Something went wrong.' });
    } finally {
      setReturningId(null);
    }
  };

  const handleCancelWaitlist = async (reservationId) => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setWaitlistCancelId(reservationId);
    setMessage(null);
    try {
      const res = await fetch(`${API_URL}/reservations/${reservationId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setWaitlist((prev) => prev.filter((w) => w._id !== reservationId));
        setMessage({ type: 'success', text: data.message || 'Removed from waitlist.' });
        setTimeout(() => setMessage(null), 4000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Could not update waitlist.' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: err?.message || 'Could not update waitlist.' });
    } finally {
      setWaitlistCancelId(null);
    }
  };

  if (loading || !user) {
    return (
      <div className="user-dashboard">
        <div className="user-dashboard-header">
          <div className="header-content">
            <h1>My Library</h1>
          </div>
        </div>
        <div style={{ padding: '2rem', textAlign: 'center' }}>Loading...</div>
      </div>
    );
  }

  return (
    <div className="user-dashboard">
      <SiteNav isGuest={false} user={user} />
      <div className="user-dashboard-header">
        <div className="header-content">
          <div>
            <h1>My Library</h1>
            <p className="user-dashboard-subtitle">Welcome back, {user.name}!</p>
          </div>
        </div>
      </div>

      <main className="user-dashboard-content">
        <section className="library-hero-card" aria-label="Library actions">
          <div className="library-hero-text">
            <h2>Pick up where you left off</h2>
            <p>Browse new books, continue reading, and manage your borrowed and purchased library.</p>
          </div>
          <Link to="/homepage" className="library-hero-btn">
            Browse Books
          </Link>
        </section>

        <section className="library-stats" aria-label="Library stats">
          <div className="library-mini-stat">
            <div className="library-mini-stat-label">Borrowed Books</div>
            <div className="library-mini-stat-value">{borrowed.length}</div>
          </div>
          <div className="library-mini-stat">
            <div className="library-mini-stat-label">Purchased Books</div>
            <div className="library-mini-stat-value">{purchased.length}</div>
          </div>
          <div className="library-mini-stat">
            <div className="library-mini-stat-label">Waitlist</div>
            <div className="library-mini-stat-value">{waitlist.length}</div>
          </div>
        </section>

        {message && (
          <div className={`user-dashboard-message user-dashboard-message-${message.type}`}>
            {message.text}
          </div>
        )}
        <section className="library-section">
          <h2>Physical book waitlist</h2>
          <p className="empty-message" style={{ marginBottom: '1rem', fontSize: '0.95rem' }}>
            When all copies are out, you can join a waitlist on the book page. The next person in line is notified when someone returns a copy.
          </p>
          {waitlist.length === 0 ? (
            <p className="empty-message">You are not waiting for any physical books.</p>
          ) : (
            <div className="library-cards">
              {waitlist.map((w) => (
                <div key={w._id} className="library-card">
                  <Link to={`/books/${w.book?._id}`} className="library-card-cover">
                    <img
                      src={w.book?.coverImage?.url || DEFAULT_BOOK_COVER}
                      alt={w.book?.title || 'Book'}
                      onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }}
                    />
                  </Link>
                  <div className="library-card-info">
                    <h3>{w.book?.title || 'Book'}</h3>
                    <p className="library-card-author">by {w.book?.author || 'Unknown'}</p>
                    <p className="library-card-due">Joined {w.createdAt ? new Date(w.createdAt).toLocaleString() : ''}</p>
                    <div className="library-card-actions">
                      <Link to={`/books/${w.book?._id}`} className="btn-view-details">View book</Link>
                      <button
                        type="button"
                        className="btn-return-book"
                        onClick={() => handleCancelWaitlist(w._id)}
                        disabled={waitlistCancelId === w._id}
                      >
                        {waitlistCancelId === w._id ? 'Removing…' : 'Leave waitlist'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="library-section">
          <h2>Borrowed Books</h2>
          {borrowed.length === 0 ? (
            <p className="empty-message">No borrowed books yet. <Link to="/homepage">Browse the library</Link> to borrow, or open a book and click &quot;Borrow this book&quot; (free or pay with eSewa).</p>
          ) : (
            <div className="library-cards">
              {borrowed.map((b) => (
                <div key={b._id} className="library-card">
                  <Link to={`/books/${b.book?._id}`} className="library-card-cover">
                    <img
                      src={b.book?.coverImage?.url || DEFAULT_BOOK_COVER}
                      alt={b.book?.title || 'Book'}
                      onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }}
                    />
                  </Link>
                  <div className="library-card-info">
                    <h3>{b.book?.title || 'Book'}</h3>
                    <p className="library-card-author">by {b.book?.author || 'Unknown'}</p>
                    {b.dueDate && (
                      <p className="library-card-due">Return by {new Date(b.dueDate).toLocaleDateString()}</p>
                    )}
                    <div className="library-card-rating">
                      <span className="library-card-rating-label">Rate:</span>
                      <div className="library-card-stars" aria-label={`Rate ${b.book?.title || 'book'} ${myRatings[b.book?._id]?.rating || 0} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`library-card-star ${(myRatings[b.book?._id]?.rating || 0) >= star ? 'filled' : ''} ${ratingBookId === b.book?._id ? 'loading' : ''}`}
                            onClick={() => handleRateBook(b.book._id, star)}
                            disabled={ratingBookId === b.book?._id}
                            title={`${star} star${star > 1 ? 's' : ''}`}
                            aria-pressed={(myRatings[b.book?._id]?.rating || 0) >= star}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      {(b.book?.averageRating != null && b.book?.ratingCount != null && b.book.ratingCount > 0) && (
                        <span className="library-card-community-rating">★ {Number(b.book.averageRating).toFixed(1)} ({b.book.ratingCount})</span>
                      )}
                    </div>
                    <div className="library-card-actions">
                      <Link to={`/books/${b.book?._id}`} className="btn-view-details">View details</Link>
                      {b.book?.hasEbook && (
                        <Link to={`/read/${b.book._id}`} className="link-read-ebook">Read E-book</Link>
                      )}
                      <button
                        type="button"
                        className="btn-return-book"
                        onClick={() => handleReturnBook(b._id, b.book)}
                        disabled={returningId === b._id}
                        title="Mark this book as returned"
                      >
                        {returningId === b._id ? 'Returning…' : 'Return book'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="library-section">
          <h2>Purchased Books</h2>
          {purchased.length === 0 ? (
            <p className="empty-message">No purchased books yet. Open any book → <strong>View Details</strong> → use <strong>Pay with eSewa</strong> to buy.</p>
          ) : (
            <div className="library-cards">
              {purchased.map((p) => (
                <div key={p._id} className="library-card">
                  <Link to={`/books/${p.book?._id}`} className="library-card-cover">
                    <img
                      src={p.book?.coverImage?.url || DEFAULT_BOOK_COVER}
                      alt={p.book?.title || 'Book'}
                      onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }}
                    />
                  </Link>
                  <div className="library-card-info">
                    <h3>{p.book?.title || 'Book'}</h3>
                    <p className="library-card-author">by {p.book?.author || 'Unknown'}</p>
                    <div className="library-card-rating">
                      <span className="library-card-rating-label">Rate:</span>
                      <div className="library-card-stars" aria-label={`Rate ${p.book?.title || 'book'} ${myRatings[p.book?._id]?.rating || 0} out of 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            className={`library-card-star ${(myRatings[p.book?._id]?.rating || 0) >= star ? 'filled' : ''} ${ratingBookId === p.book?._id ? 'loading' : ''}`}
                            onClick={() => handleRateBook(p.book._id, star)}
                            disabled={ratingBookId === p.book?._id}
                            title={`${star} star${star > 1 ? 's' : ''}`}
                            aria-pressed={(myRatings[p.book?._id]?.rating || 0) >= star}
                          >
                            ★
                          </button>
                        ))}
                      </div>
                      {(p.book?.averageRating != null && p.book?.ratingCount != null && p.book.ratingCount > 0) && (
                        <span className="library-card-community-rating">★ {Number(p.book.averageRating).toFixed(1)} ({p.book.ratingCount})</span>
                      )}
                    </div>
                    <div className="library-card-actions">
                      <Link to={`/books/${p.book?._id}`} className="btn-view-details">View details</Link>
                      {p.book?.hasEbook && (
                        <Link to={`/read/${p.book._id}`} className="link-read-ebook">Read E-book</Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};

export default UserDashboard;
