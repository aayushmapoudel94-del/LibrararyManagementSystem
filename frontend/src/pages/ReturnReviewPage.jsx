import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import { showToast } from '../components/Toast.jsx';
import './ReturnReviewPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const ReturnReviewPage = () => {
  const { bookId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const prefill = location.state || {};

  const [user, setUser] = useState(null);
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [rating, setRating] = useState(0);
  const [hoverStar, setHoverStar] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) {
      navigate('/login');
      return;
    }
    try {
      setUser(JSON.parse(userData));
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (!bookId) {
      navigate('/my-library');
      return;
    }
    const fetchBook = async () => {
      try {
        const res = await fetch(`${API_URL}/books/${bookId}`);
        const data = await res.json();
        if (data.success && data.data) {
          setBook(data.data);
        } else {
          setBook({
            _id: bookId,
            title: prefill.title || 'This book',
            author: prefill.author || 'Unknown',
            coverImage: prefill.coverUrl ? { url: prefill.coverUrl } : null
          });
        }
      } catch {
        setBook({
          _id: bookId,
          title: prefill.title || 'This book',
          author: prefill.author || 'Unknown',
          coverImage: prefill.coverUrl ? { url: prefill.coverUrl } : null
        });
      } finally {
        setLoading(false);
      }
    };
    fetchBook();
  }, [bookId, navigate, prefill.title, prefill.author, prefill.coverUrl]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (rating < 1 || rating > 5) {
      showToast('Please tap a star rating (1–5).', 'warning');
      return;
    }
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/ratings`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          bookId,
          rating,
          comment: comment.trim() || undefined
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast('Thanks — your review was saved!', 'success');
        navigate('/my-library');
      } else {
        showToast(data.message || 'Could not save review.', 'error');
      }
    } catch (err) {
      showToast(err?.message || 'Something went wrong.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSkip = () => {
    navigate('/my-library');
  };

  if (loading || !user) {
    return (
      <div className="return-review-page return-review-loading">
        <p>Loading…</p>
      </div>
    );
  }

  const title = book?.title || prefill.title || 'Book';
  const author = book?.author || prefill.author || '';
  const cover = book?.coverImage?.url || prefill.coverUrl || DEFAULT_BOOK_COVER;

  return (
    <div className="return-review-page">
      <SiteNav isGuest={false} user={user} />
      <main className="return-review-main">
        <div className="return-review-bg" aria-hidden="true" />
        <div className="return-review-card">
          <div className="return-review-success">
            <span className="return-review-check" aria-hidden="true">✓</span>
            <h1>Book returned</h1>
            <p className="return-review-lead">
              How was your read? Leave a quick rating — it helps others discover great books.
            </p>
          </div>

          <div className="return-review-book">
            <img
              src={cover}
              alt=""
              className="return-review-cover"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = DEFAULT_BOOK_COVER;
              }}
            />
            <div className="return-review-book-meta">
              <h2>{title}</h2>
              {author && <p className="return-review-author">by {author}</p>}
            </div>
          </div>

          <form className="return-review-form" onSubmit={handleSubmit}>
            <label className="return-review-label">Your rating</label>
            <div
              className="return-review-stars"
              role="group"
              aria-label="Star rating"
              onMouseLeave={() => setHoverStar(0)}
            >
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`return-review-star ${(hoverStar || rating) >= star ? 'active' : ''}`}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverStar(star)}
                  aria-label={`${star} star${star > 1 ? 's' : ''}`}
                  aria-pressed={rating === star}
                >
                  ★
                </button>
              ))}
            </div>
            <p className="return-review-rating-hint">
              {rating === 0 ? 'Tap the stars' : `${rating} out of 5`}
            </p>

            <label htmlFor="return-review-comment" className="return-review-label">
              Short review <span className="return-review-optional">(optional)</span>
            </label>
            <textarea
              id="return-review-comment"
              className="return-review-textarea"
              rows={4}
              maxLength={500}
              placeholder="What did you think? No spoilers needed — just a line or two."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            <span className="return-review-count">{comment.length}/500</span>

            <div className="return-review-actions">
              <button type="button" className="return-review-btn skip" onClick={handleSkip} disabled={submitting}>
                Skip
              </button>
              <button type="submit" className="return-review-btn submit" disabled={submitting || rating < 1}>
                {submitting ? 'Saving…' : 'Submit review'}
              </button>
            </div>
          </form>

          <p className="return-review-footer-note">
            <Link to="/my-library">Back to My Library</Link>
            {' · '}
            <Link to="/homepage">Home</Link>
          </p>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default ReturnReviewPage;
