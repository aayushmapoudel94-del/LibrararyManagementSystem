import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import './QuotesPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const QuotesPage = () => {
  const navigate = useNavigate();
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [user, setUser] = useState(null);
  const [likedQuotes, setLikedQuotes] = useState(new Set());

  const userData = localStorage.getItem('user');
  const token = localStorage.getItem('token');

  useEffect(() => {
    if (userData) {
      setUser(JSON.parse(userData));
    }
    if (!token) {
      navigate('/login');
      return;
    }
    fetchQuotes(1);
  }, [token, navigate]);

  const fetchQuotes = async (pageNum) => {
    setLoading(true);
    try {
      const res = await fetch(
        `${API_URL}/quotes?page=${pageNum}&limit=12${searchTerm ? `&search=${searchTerm}` : ''}`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        setQuotes(data.data || []);
        setTotal(data.total || 0);
        setTotalPages(data.pages || 1);
        setPage(pageNum);
        // Track liked quotes
        const liked = new Set(
          data.data?.filter(q => q.likes?.includes(user?._id)).map(q => q._id) || []
        );
        setLikedQuotes(liked);
      }
    } catch (error) {
      console.error('Error fetching quotes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleLikeQuote = async (quoteId) => {
    try {
      const res = await fetch(`${API_URL}/quotes/${quoteId}/like`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        const data = await res.json();
        setQuotes(quotes.map(q => q._id === quoteId ? data.data : q));
        if (likedQuotes.has(quoteId)) {
          setLikedQuotes(prev => {
            const newSet = new Set(prev);
            newSet.delete(quoteId);
            return newSet;
          });
        } else {
          setLikedQuotes(prev => new Set([...prev, quoteId]));
        }
      }
    } catch (error) {
      console.error('Error liking quote:', error);
    }
  };

  const handleDeleteQuote = async (quoteId) => {
    if (!window.confirm('Are you sure you want to delete this quote?')) return;
    
    try {
      const res = await fetch(`${API_URL}/quotes/${quoteId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (res.ok) {
        setQuotes(quotes.filter(q => q._id !== quoteId));
      }
    } catch (error) {
      console.error('Error deleting quote:', error);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchQuotes(1);
  };

  return (
    <>
      <SiteNav user={user} isGuest={false} />
      <div className="quotes-page">
        <div className="quotes-container">
          <div className="quotes-header">
            <div className="header-content">
              <h1>✨ Quotes Collection</h1>
              <p>Discover and share inspiring quotes from your favorite books</p>
            </div>
            {user?.role === 'author' && (
              <button 
                className="btn-add-quote"
                onClick={() => navigate('/add-quote')}
              >
                + Add Quote
              </button>
            )}
          </div>

          <form onSubmit={handleSearch} className="quotes-search">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search quotes by book or author..."
              className="search-input"
            />
            <button type="submit" className="btn-search">Search</button>
          </form>

          {loading && <div className="loading">Loading quotes...</div>}

          {!loading && quotes.length === 0 ? (
            <div className="empty-state">
              <p>No quotes found</p>
              <p className="empty-subtitle">
                {user?.role === 'author' ? 'Be the first to add an inspiring quote!' : 'Check back soon for more quotes'}
              </p>
            </div>
          ) : (
            <>
              <div className="quotes-stats">
                <span>{total} Total Quotes</span>
                <span>Page {page} of {totalPages}</span>
              </div>

              <div className="quotes-grid">
                {quotes.map(quote => (
                  <div key={quote._id} className="quote-item">
                    <div className="quote-card">
                      <div className="quote-text">
                        <svg className="quote-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path d="M3 21c3 0 7-1 7-8V5c0-1.25-4.716-5-7-5 0 0-4 3-4 6.5S0 11 3 13h4c1-1 2-3 2-5s-4-5-6-5-6 4-6 8c0 7 4 7 7 7z"></path>
                        </svg>
                        {quote.text}
                      </div>

                      <div className="quote-footer">
                        <div className="quote-meta">
                          <p className="quote-book">📚 {quote.book?.title}</p>
                          {quote.author && (
                            <p className="quote-author">— {quote.author.name}</p>
                          )}
                        </div>

                        <div className="quote-actions">
                          <button 
                            className={`btn-like ${likedQuotes.has(quote._id) ? 'liked' : ''}`}
                            onClick={() => handleLikeQuote(quote._id)}
                          >
                            ❤️ {quote.likes?.length || 0}
                          </button>
                          {user?._id === quote.author?._id && (
                            <button 
                              className="btn-delete"
                              onClick={() => handleDeleteQuote(quote._id)}
                              title="Delete quote"
                            >
                              🗑️
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {!loading && totalPages > 1 && (
                <div className="pagination">
                  <button 
                    onClick={() => fetchQuotes(Math.max(1, page - 1))}
                    disabled={page === 1}
                    className="btn-page"
                  >
                    ← Previous
                  </button>
                  <span className="page-info">Page {page} of {totalPages}</span>
                  <button 
                    onClick={() => fetchQuotes(Math.min(totalPages, page + 1))}
                    disabled={page === totalPages}
                    className="btn-page"
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
      <SiteFooter />
    </>
  );
};

export default QuotesPage;
