// frontend/src/pages/HomePage.jsx - UPDATED with restored design
import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import SiteNav from "../components/SiteNav.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import { useCart } from '../context/CartContext.jsx';
import CartIcon from '../components/CartIcon.jsx';
import './HomePage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const GENRES = [
  'All Books',
  'Adventures',
  'Drama',
  'Fiction',
  'General',
  'Mystery - Thriller',
  'Romance',
  'Romantic',
  'Humorous'
];

const HomePage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToCart, cart } = useCart();
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [allBooks, setAllBooks] = useState([]);
  const [displayCount, setDisplayCount] = useState(12);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedGenre, setSelectedGenre] = useState('All Books');
  const [searchQuery, setSearchQuery] = useState('');
  const [stats, setStats] = useState({
    booksRead: 0,
    currentlyReading: 0,
    borrowed: 0
  });
  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [selectedBook, setSelectedBook] = useState(null);
  const [borrowForm, setBorrowForm] = useState({
    borrowerName: '',
    borrowerEmail: '',
    borrowerPhone: '',
    borrowerAddress: '',
    borrowerNotes: ''
  });
  const [borrowPaymentLoading, setBorrowPaymentLoading] = useState(false);
  const [borrowPaymentError, setBorrowPaymentError] = useState('');
  const [paymentNotice, setPaymentNotice] = useState(null);
  const BORROW_FEE_NPR = 10;

  useEffect(() => {
    const payment = searchParams.get('payment');
    const reason = searchParams.get('reason');
    if (payment !== 'failed') return;
    const byReason = {
      missing_oid: 'We could not confirm your payment (missing order reference). If money was deducted, contact support with your eSewa receipt.',
      missing_transaction_uuid: 'We could not confirm your payment (missing transaction reference). If money was deducted, contact support with your eSewa receipt.',
      invalid_order: 'We could not find this order. Try paying again, or contact support if you were charged.',
      error: 'Something went wrong while confirming payment. Check My Library or your cart; contact support if needed.'
    };
    const text = byReason[reason] || 'Payment could not be completed or verified.';
    setPaymentNotice({ type: 'error', text });
    setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    // Check if user is logged in
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      const role = (parsedUser.role || '').toLowerCase();
      // Show user home page for all roles - admins/authors can switch to User Dashboard to browse as user
      setUser(parsedUser);
      fetchBooks();
      fetchMyStats();
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/login');
    }
  }, [navigate]);

  const fetchMyStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };

      const [borrowRes, purchaseRes] = await Promise.all([
        fetch(`${API_URL}/borrow/my-books`, { headers }),
        fetch(`${API_URL}/purchase/my-purchases`, { headers })
      ]);

      const borrowData = await borrowRes.json();
      const purchaseData = await purchaseRes.json();

      const borrowList = borrowData?.success ? (borrowData.data || []) : [];
      const purchaseList = purchaseData?.success ? (purchaseData.data || []) : [];

      const borrowedCount = borrowList.length;
      // Define "Currently Reading" as books you borrowed as e-books (ebook reader).
      const currentlyReadingCount = borrowList.filter(
        (b) =>
          (b.bookType || '').toLowerCase() === 'ebook' ||
          (b.book?.bookType || '').toLowerCase() === 'ebook' ||
          !!b.book?.hasEbook
      ).length;

      // Define "Books Read" as total library items (borrowed + purchased).
      setStats({
        booksRead: purchasedCount(purchaseList) + borrowedCount,
        currentlyReading: currentlyReadingCount,
        borrowed: borrowedCount
      });
    } catch (e) {
      console.error('Failed to fetch stats:', e);
      setStats({ booksRead: 0, currentlyReading: 0, borrowed: 0 });
    }
  };

  const purchasedCount = (purchaseList) => (Array.isArray(purchaseList) ? purchaseList.length : 0);

  // Fetch real books from database (100 limit for 50+ books)
  const fetchBooks = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/books?limit=100`);
      const data = await response.json();

      if (data.success) {
        const fetched = data.data;
        setAllBooks(fetched);
        setBooks(fetched.slice(0, displayCount));
      }
    } catch (error) {
      console.error('Error fetching books:', error);
      setError('Failed to load books');
    } finally {
      setLoading(false);
    }
  };

  const handleSeeMore = () => {
    const nextCount = Math.min(displayCount + 12, allBooks.length);
    setDisplayCount(nextCount);
    setBooks(allBooks.slice(0, nextCount));
  };

  const handleGenreFilter = (genre) => {
    setSelectedGenre(genre);
    filterBooks(genre, searchQuery);
  };

  const handleSearch = (query) => {
    setSearchQuery(query);
    filterBooks(selectedGenre, query);
  };

  const filterBooks = (genre, search) => {
    let filtered = allBooks;

    // Filter by genre
    if (genre !== 'All Books') {
      filtered = filtered.filter(book => 
        book.genre?.toLowerCase() === genre.toLowerCase() ||
        book.category?.toLowerCase() === genre.toLowerCase()
      );
    }

    // Filter by search query
    if (search.trim()) {
      const searchLower = search.toLowerCase();
      filtered = filtered.filter(book =>
        book.title?.toLowerCase().includes(searchLower) ||
        book.author?.toLowerCase().includes(searchLower) ||
        book.genre?.toLowerCase().includes(searchLower) ||
        book.category?.toLowerCase().includes(searchLower) ||
        book.description?.toLowerCase().includes(searchLower)
      );
    }

    setBooks(filtered.slice(0, displayCount));
  };

  const openBorrowModal = (book, bookType = 'physical') => {
    setBorrowPaymentError('');
    setSelectedBook({ id: book._id, title: book.title, bookType: book.bookType === 'ebook' ? 'ebook' : bookType });
    setBorrowForm({
      borrowerName: user?.name || '',
      borrowerEmail: user?.email || '',
      borrowerPhone: '',
      borrowerAddress: '',
      borrowerNotes: ''
    });
    setShowBorrowModal(true);
  };

  const closeBorrowModal = () => {
    setShowBorrowModal(false);
    setSelectedBook(null);
  };

  const handleBorrowPayWithEsewa = async (e) => {
    e.preventDefault();
    if (!selectedBook) return;
    const { borrowerName, borrowerEmail, borrowerPhone, borrowerAddress, borrowerNotes } = borrowForm;
    if (!borrowerName?.trim() || !borrowerEmail?.trim() || !borrowerPhone?.trim() || !borrowerAddress?.trim()) {
      setBorrowPaymentError('Please fill in all required fields: Name, Email, Phone, and Address.');
      return;
    }
    setBorrowPaymentError('');
    const token = localStorage.getItem('token');
    if (!token) {
      navigate('/login');
      return;
    }
    setBorrowPaymentLoading(true);
    try {
      const res = await fetch(`${API_URL}/purchase/initiate-payment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          bookId: selectedBook.id,
          gateway: 'esewa',
          purpose: 'borrow',
          borrowBookType: selectedBook.bookType,
          borrowerName: borrowerName.trim(),
          borrowerEmail: borrowerEmail.trim(),
          borrowerPhone: borrowerPhone.trim(),
          borrowerAddress: borrowerAddress.trim(),
          borrowerNotes: borrowerNotes?.trim() || ''
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setBorrowPaymentError(data?.message || 'Could not start payment. Please try again.');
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
      setBorrowPaymentError('Invalid response from server.');
    } catch (err) {
      console.error('Borrow payment error:', err);
      setBorrowPaymentError(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBorrowPaymentLoading(false);
    }
  };

  const handlePurchase = async (bookId) => {
    if (!window.confirm('Are you sure you want to purchase this book?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/purchase`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ bookId })
      });

      const data = await response.json();
      if (data.success) {
        alert('Book purchased successfully!');
        fetchBooks();
      } else {
        alert(data.message);
      }
    } catch (error) {
      console.error('Purchase error:', error);
      alert('Failed to purchase book');
    }
  };

  // Show loading while checking auth
  if (!user) {
    return (
      <div className="loading-screen">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="home-page">
      <SiteNav isGuest={false} user={user} />

      {paymentNotice && (
        <div
          className={`home-payment-notice home-payment-notice-${paymentNotice.type}`}
          role="alert"
        >
          <span className="home-payment-notice-text">{paymentNotice.text}</span>
          <button
            type="button"
            className="home-payment-notice-dismiss"
            onClick={() => setPaymentNotice(null)}
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      )}

      <div className="home-container">
        {/* Main Content Area */}
        <div className="main-content">
          {/* Hero Section with Stats */}
          <section className="hero-section">
            <h1 className="hero-title">Hi, {user.name}!</h1>
            <p className="hero-subtitle">Ready to continue your reading journey?</p>
            
            <div className="stats-row">
              <div className="stat-box">
                <div className="stat-number">{stats.booksRead}</div>
                <div className="stat-label">BOOKS READ</div>
              </div>
              <div className="stat-box">
                <div className="stat-number">{stats.currentlyReading}</div>
                <div className="stat-label">CURRENTLY READING</div>
              </div>
              <div className="stat-box">
                <div className="stat-number">{stats.borrowed}</div>
                <div className="stat-label">BORROWED</div>
              </div>
            </div>
          </section>

          {/* Search Section */}
          <section className="search-section">
            <div className="search-container">
              <div className="search-icon"></div>
              <input
                type="text"
                className="search-input"
                placeholder="Search books by title, author, genre..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
              />
              {searchQuery && (
                <button 
                  className="search-clear"
                  onClick={() => handleSearch('')}
                  aria-label="Clear search"
                >
                  ✕
                </button>
              )}
            </div>
            {searchQuery && (
              <p className="search-results-text">
                {books.length} result{books.length !== 1 ? 's' : ''} found for "{searchQuery}"
              </p>
            )}
          </section>

          {/* Continue Reading Section */}
          {stats.currentlyReading > 0 && (
            <section className="continue-reading-section">
              <h2 className="section-title">Continue reading</h2>
              <p className="section-subtitle">Pick up where you left off in the e-book reader.</p>
              <div className="continue-reading-card">
                {/* Placeholder for currently reading book */}
                <div className="reading-book-cover">
                  <img src={DEFAULT_BOOK_COVER} alt="Currently reading" />
                </div>
                <div className="reading-book-info">
                  <h3>Marketing MERN Stack Development</h3>
                  <p className="reading-author">by John Doe</p>
                </div>
              </div>
            </section>
          )}

          {/* Featured Books Section */}
          <section className="featured-section">
            <div className="featured-header">
              <h2 className="section-title">Featured This Week</h2>
              <div className="featured-actions">
                <button type="button" onClick={handleSeeMore} className="btn-see-more-orange">
                  See More
                </button>
                <button type="button" onClick={() => navigate('/browse')} className="btn-view-all-books">
                  View all books ({allBooks.length}) →
                </button>
                <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="btn-back-top">
                  Back to top
                </button>
              </div>
            </div>

            {loading ? (
              <div className="loading-books">
                <div className="spinner"></div>
                <p>Loading books...</p>
              </div>
            ) : error ? (
              <div className="error-message">
                <p>{error}</p>
                <button onClick={fetchBooks} className="btn-retry">Retry</button>
              </div>
            ) : books.length === 0 ? (
              <div className="no-books">
                <p>No books available yet.</p>
                {user.role === 'admin' && (
                  <button onClick={() => navigate('/admin/books/add')} className="btn-upload">
                    Add First Book
                  </button>
                )}
              </div>
            ) : (
              <div className="featured-grid">
                {books.map((book) => (
                  <div
                    key={book._id}
                    className="featured-book-card"
                    onClick={() => navigate(`/books/${book._id}`)}
                  >
                    <div className="featured-book-cover">
                      <img
                        src={book.coverImage?.url || DEFAULT_BOOK_COVER}
                        alt={book.title}
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = DEFAULT_BOOK_COVER;
                        }}
                      />
                    </div>
                    <div className="featured-book-info">
                      <h3 className="featured-book-title">{book.title}</h3>
                      <p className="featured-book-author">{book.author}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Become Author CTA - for regular users only */}
          {user.role === 'user' && (
            <section className="become-author-cta-section">
              <div className="become-author-cta-card">
                <div className="become-author-cta-content">
                  <h2>Want to add books?</h2>
                  <p>Register as an author to publish and manage your books. Add your author information, then use the Author Dashboard to submit books.</p>
                  <button type="button" className="btn-become-author" onClick={() => navigate('/become-author')}>
                    Become an Author
                  </button>
                </div>
                <div className="become-author-cta-icon">✍️</div>
              </div>
            </section>
          )}
        </div>

        {/* Sidebar - Genre Filter */}
        <aside className="genre-sidebar">
          <h3 className="sidebar-title">Filter by Genre</h3>
          <div className="genre-filter-list">
            {GENRES.map((genre) => (
              <button
                key={genre}
                className={`genre-filter-btn ${selectedGenre === genre ? 'active' : ''}`}
                onClick={() => handleGenreFilter(genre)}
              >
                {genre}
              </button>
            ))}
          </div>
        </aside>
      </div>

      {/* Borrow Form Modal — pay with eSewa to borrow */}
      {showBorrowModal && selectedBook && (
        <div className="borrow-modal-overlay" onClick={closeBorrowModal}>
          <div className="borrow-modal" onClick={(e) => e.stopPropagation()}>
            <div className="borrow-modal-header">
              <h2>Borrow &amp; Read</h2>
              <p className="borrow-modal-subtitle">
                Fill in your details, then pay {BORROW_FEE_NPR} with eSewa to borrow &quot;{selectedBook.title}&quot;
              </p>
              <button type="button" className="borrow-modal-close" onClick={closeBorrowModal} aria-label="Close">
                ×
              </button>
            </div>
            {borrowPaymentError && (
              <div className="borrow-modal-error">{borrowPaymentError}</div>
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
                Payment required to borrow. You will be redirected to eSewa to pay {BORROW_FEE_NPR}, then the book will be added to your library.
              </p>
              <div className="borrow-form-actions">
                <button type="button" className="btn-cancel" onClick={closeBorrowModal}>
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-pay-logo btn-pay-esewa borrow-esewa-btn"
                  onClick={handleBorrowPayWithEsewa}
                  disabled={borrowPaymentLoading}
                  title="Pay to borrow"
                >
                  <img src="/images/esewa-logo.svg" alt="eSewa" className="payment-logo" />
                  <span className="payment-logo-text">
                    {borrowPaymentLoading ? 'Redirecting to eSewa…' : `Pay ${BORROW_FEE_NPR} — Borrow &amp; Read`}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
};

export default HomePage;
