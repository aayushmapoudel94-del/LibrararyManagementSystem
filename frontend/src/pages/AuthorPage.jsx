// frontend/src/pages/AuthorPage.jsx - Author Dashboard: Add Book is the main feature
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import './AuthorPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const AuthorPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [myBooks, setMyBooks] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      const role = (parsedUser.role || '').toLowerCase();
      if (role !== 'author') {
        navigate('/homepage');
        return;
      }
      setUser({ ...parsedUser, role: 'author' });
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchMyBooks();
    }
  }, [user]);

  const activeDraftsCount = useMemo(() => {
    // "Active Drafts" = anything not approved yet
    return (myBooks || []).filter((b) => !b?.isApproved).length;
  }, [myBooks]);

  const approvedBooks = useMemo(() => {
    return (myBooks || []).filter((b) => !!b?.isApproved);
  }, [myBooks]);

  const fetchMyBooks = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/author/my-books`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();

      if (data.success) {
        setMyBooks(data.data);
      }
    } catch (error) {
      console.error('Error fetching books:', error);
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="loading-screen">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="author-page author-dashboard">
      <SiteNav isGuest={false} user={user} />

      <div className="author-dashboard-content">
        <div className="author-dashboard-title-block">
          <h1 className="author-dashboard-title">Author Dashboard</h1>
        </div>

        <section className="author-hero-card" aria-label="Add new book">
          <div className="author-hero-text">
            <h2>Begin Your Next Masterpiece</h2>
            <p>Ready to bring a new world to life? Start your next manuscript today.</p>
          </div>

          <button type="button" onClick={() => navigate('/author/add-book')} className="author-hero-btn">
            Add New Book
          </button>
        </section>

        <section className="author-reader-questions-card" aria-label="Reader Questions">
          <div className="reader-questions-content">
            <div className="reader-questions-icon">📨</div>
            <div className="reader-questions-text">
              <h2>Questions from Your Readers</h2>
              <p>Connect with your audience and answer their questions directly</p>
            </div>
          </div>
          <button 
            type="button" 
            onClick={() => navigate('/author/questions')} 
            className="author-questions-btn"
          >
            View Reader Questions
          </button>
        </section>

        <section className="author-mybooks-section">
          <div className="author-mybooks-header">
            <h2 className="author-mybooks-title">Your Uploaded Books</h2>
            <div className="author-mybooks-subtitle">
              Total: <strong>{myBooks.length}</strong> • Pending: <strong>{activeDraftsCount}</strong> • Approved: <strong>{approvedBooks.length}</strong>
            </div>
          </div>

          {loading ? (
            <div className="loading-books">
              <div className="spinner"></div>
              <p>Loading your books...</p>
            </div>
          ) : myBooks.length === 0 ? (
            <div className="no-books">
              <p>You haven't added any books yet.</p>
              <button onClick={() => navigate('/author/add-book')} className="btn-primary">
                Add Your First Book
              </button>
            </div>
          ) : (
            <div className="books-grid">
              {myBooks.map((book) => (
                <div key={book._id} className="book-card">
                  <div className="book-cover-image">
                    {book.coverImage?.url ? (
                      <img src={book.coverImage.url} alt={book.title} />
                    ) : (
                      <div className="book-cover-placeholder">📚</div>
                    )}
                  </div>
                  <h4 className="book-title">{book.title}</h4>
                  <p className="book-author">{book.author}</p>
                  <p className="book-category">{book.category}</p>
                  {book.genre && <p className="book-genre">Genre: {book.genre}</p>}

                  <div className="book-info">
                    <span className={`status-badge ${book.isApproved ? 'status-approved' : 'status-pending'}`}>
                      {book.isApproved ? '✓ Approved' : '⏳ Pending Approval'}
                    </span>
                  </div>

                  <div className="author-book-actions">
                    <button type="button" className="btn-view" onClick={() => navigate(`/books/${book._id}`)}>
                      View
                    </button>
                    <button
                      type="button"
                      className="btn-edit"
                      onClick={() => navigate(`/author/books/${book._id}/edit`)}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <SiteFooter />
    </div>
  );
};

export default AuthorPage;
