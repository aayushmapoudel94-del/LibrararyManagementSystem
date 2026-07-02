// Browse All Books – shortcut from "See more". Filter by category & genre to see all books of that genre.
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import { defaultPurchaseFormat, resolveSaleNprClient } from '../utils/purchasePrice.js';
import { useCart } from '../context/CartContext.jsx';
import CartIcon from '../components/CartIcon.jsx';
import { showToast } from '../components/Toast.jsx';
import './HomePage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';

const BrowseBooksPage = () => {
  const navigate = useNavigate();
  const { addToCart, cart } = useCart();
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [genres, setGenres] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [genre, setGenre] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }
    try {
      setUser(JSON.parse(userData));
      fetchGenres();
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) return;
    fetchBooks();
  }, [category, genre]);

  const fetchGenres = async () => {
    try {
      const res = await fetch(`${API_URL}/books/genres`);
      const data = await res.json();
      if (data.success) setGenres(data.data || []);
    } catch {
      setGenres([]);
    }
  };

  const fetchBooks = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams({ limit: '100' });
      if (category) params.set('category', category);
      if (genre) params.set('genre', genre);
      if (search) params.set('search', search);
      const res = await fetch(`${API_URL}/books?${params}`);
      const data = await res.json();
      if (data.success) setBooks(data.data);
      else setError(data.message || 'Failed to load books');
    } catch (err) {
      console.error(err);
      setError('Failed to load books');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchBooks();
  };

  const donatedBooks = books.filter((book) => book.isDonated);
  const regularBooks = books.filter((book) => !book.isDonated);

  const renderBookCard = (book) => (
    <div
      key={book._id}
      className={`book-card ${book.isDonated ? 'book-card-donated' : ''}`}
      onClick={() => navigate(`/books/${book._id}`)}
    >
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
        {book.isDonated && <span className="badge-donated">Donated</span>}
        {book.isThrift && <span className="badge-thrift">♻️ Thrift</span>}
        {book.isForSale && (
          <span className="badge-sale">{resolveSaleNprClient(book, defaultPurchaseFormat(book)).toLocaleString()}</span>
        )}
        {(book.hasEbook || book.bookType === 'ebook' || book.bookType === 'both') && <span className="badge-ebook">📱 E-Book</span>}
      </div>
      <div className="book-info">
        <span className={`availability ${book.isDonated ? 'donated' : book.availableCopies > 0 ? 'available' : 'unavailable'}`}>
          {book.isDonated ? 'Free to borrow' : book.availableCopies > 0 ? `${book.availableCopies} available` : 'Not available'}
        </span>
      </div>
      <div className="book-actions">
        {(book.hasEbook || book.bookType === 'ebook' || book.bookType === 'both') && (
          <button
            className="btn-read-ebook"
            onClick={(e) => { e.stopPropagation(); navigate(`/read/${book._id}`); }}
          >
            📱 Read E-Book
          </button>
        )}
      </div>
    </div>
  );

  return (
    <div className="home-page">
      <SiteNav isGuest={false} user={user} />

      <section className="featured-books browse-books-section">
        <div className="section-header">
          <h2>Browse All Books</h2>
          <p className="browse-subtitle">View all {books.length} books. Use filters or search below.</p>
          <div className="browse-toolbar">
            <form onSubmit={handleSearchSubmit} className="browse-search-form">
              <input
                type="text"
                placeholder="Search by title or author..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="browse-search-input"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="browse-category-select"
              >
                <option value="">All categories</option>
                <option value="Fiction">Fiction</option>
                <option value="Non-Fiction">Non-Fiction</option>
                <option value="Academic">Academic</option>
                <option value="Reference">Reference</option>
                <option value="Magazine">Magazine</option>
                <option value="Other">Other</option>
              </select>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="browse-category-select"
                title="Show all books in this genre"
              >
                <option value="">All genres</option>
                {genres.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <button type="submit" className="btn-see-more">Search</button>
            </form>
            <button
              type="button"
              className="btn-view-all"
              onClick={() => navigate('/homepage')}
            >
              ← Back to Home
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-books">
            <div className="spinner" />
            <p>Loading books…</p>
          </div>
        ) : error ? (
          <div className="error-message">
            <p>{error}</p>
            <button onClick={fetchBooks} className="btn-retry">Retry</button>
          </div>
        ) : books.length === 0 ? (
          <div className="no-books">
            <p>No books match your filters. Try a different search or category.</p>
            <button onClick={() => { setSearch(''); setCategory(''); setGenre(''); fetchBooks(); }} className="btn-upload">
              Clear filters
            </button>
          </div>
        ) : (
          <>
            {donatedBooks.length > 0 && (
              <section className="donated-books-section">
                <div className="section-subheader">
                  <h3>Donated Books</h3>
                  <p>{donatedBooks.length} donated book{donatedBooks.length === 1 ? '' : 's'} separated from the regular collection.</p>
                </div>
                <div className="books-grid">
                  {donatedBooks.map(renderBookCard)}
                </div>
              </section>
            )}
            {regularBooks.length > 0 && (
              <section className="regular-books-section">
                <div className="section-subheader">
                  <h3>Library Books</h3>
                  <p>{regularBooks.length} book{regularBooks.length === 1 ? '' : 's'} available in the main collection.</p>
                </div>
                <div className="books-grid">
                  {regularBooks.map(renderBookCard)}
                </div>
              </section>
            )}
          </>
        )}
      </section>

      <SiteFooter />
    </div>
  );
};

export default BrowseBooksPage;
