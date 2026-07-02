import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { useCart } from '../context/CartContext.jsx';
import CartIcon from '../components/CartIcon.jsx';
import { showToast } from '../components/Toast.jsx';
import { DEFAULT_BOOK_COVER } from '../utils/constants.js';
import './EbooksPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';

const EbooksPage = () => {
  const navigate = useNavigate();
  const { addToCart, cart } = useCart();
  const [user, setUser] = useState(null);
  const [ebooks, setEbooks] = useState([]);
  const [booksWithEbook, setBooksWithEbook] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingBrowse, setLoadingBrowse] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [genres, setGenres] = useState([]);
  const [categories] = useState(['Fiction', 'Non-Fiction', 'Academic', 'Reference', 'Magazine', 'Other']);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }
    try {
      const parsedUser = JSON.parse(userData);
      
      // Admins cannot access ebook browsing
      if (parsedUser.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      
      setUser(parsedUser);
      fetchEbooks();
      fetchGenres();
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    fetchBooksWithEbook();
  }, [searchQuery, selectedGenre, selectedCategory]);

  const fetchEbooks = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [borrowRes, purchaseRes] = await Promise.all([
        fetch(`${API_URL}/borrow/my-books`, { headers }),
        fetch(`${API_URL}/purchase/my-purchases`, { headers })
      ]);
      const borrowData = await borrowRes.json();
      const purchaseData = await purchaseRes.json();
      const list = [];
      (borrowData.data || []).forEach((b) => {
        if (b.book?.hasEbook && b.book?._id) list.push({ ...b.book, source: 'borrowed' });
      });
      (purchaseData.data || []).forEach((p) => {
        if (p.book?.hasEbook && p.book?._id && !list.some((e) => e._id === p.book._id)) {
          list.push({ ...p.book, source: 'purchased' });
        }
      });
      setEbooks(list);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGenres = async () => {
    try {
      const res = await fetch(`${API_URL}/books/genres`);
      const data = await res.json();
      if (data.success) setGenres(data.data || []);
    } catch (err) {
      console.error(err);
      setGenres([]);
    }
  };

  const fetchBooksWithEbook = async () => {
    try {
      setLoadingBrowse(true);
      const params = new URLSearchParams();
      params.append('limit', '200');
      if (searchQuery.trim()) params.append('search', searchQuery.trim());
      if (selectedGenre) params.append('genre', selectedGenre);
      if (selectedCategory) params.append('category', selectedCategory);
      
      const res = await fetch(`${API_URL}/books?${params.toString()}`);
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) {
        // Filter to only show books that have ebooks
        const withEbook = data.data.filter(
          (b) => b.hasEbook && (b.bookType === 'ebook' || b.bookType === 'both')
        );
        setBooksWithEbook(withEbook);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBrowse(false);
    }
  };

  const myBookIds = new Set(ebooks.map((b) => b._id));

  const handleSearch = (e) => {
    e.preventDefault();
    fetchBooksWithEbook();
  };

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedGenre('');
    setSelectedCategory('');
  };

  if (!user) return null;

  return (
    <div className="ebooks-page">
      <SiteNav isGuest={false} user={user} />
      <main className="ebooks-main">
        <header className="ebooks-header">
          <h1>E-books</h1>
          <p className="ebooks-subtitle">Same books as physical  buy once, read the full e-book here in your mood.</p>
          <Link to="/homepage" className="ebooks-browse">Browse all books</Link>
        </header>

        <section className="ebooks-section">
          <h2 className="ebooks-section-title">Your e-books (read now)</h2>
          {loading ? (
            <div className="ebooks-loading">
              <div className="ebooks-spinner" />
              <p>Loading your e-books…</p>
            </div>
          ) : ebooks.length === 0 ? (
            <div className="ebooks-empty">
              <p>You don’t have any e-books yet.</p>
              <p>Buy or borrow a book below (same as physical) to read the e-book here.</p>
            </div>
          ) : (
            <ul className="ebooks-list">
              {ebooks.map((book) => (
                <li key={book._id} className="ebooks-card">
                  <div className="ebooks-card-cover">
                    <img src={book.coverImage?.url || DEFAULT_BOOK_COVER} alt="" onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }} />
                  </div>
                  <div className="ebooks-card-info">
                    <h2>{book.title}</h2>
                    {book.author && <p className="ebooks-card-author">{book.author}</p>}
                    <button
                      type="button"
                      className="ebooks-read-btn"
                      onClick={() => navigate(`/read/${book._id}`)}
                    >
                      Read in my mood
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="ebooks-section ebooks-section-browse">
          <h2 className="ebooks-section-title">Browse e-books library</h2>
          <p className="ebooks-section-desc">These are the same titles as our physical books. Pay once to read the full e-book (all pages) here.</p>
          
          {/* Search and Filter Controls */}
          <div className="ebooks-filters">
            <form className="ebooks-search-form" onSubmit={handleSearch}>
              <input
                type="text"
                className="ebooks-search-input"
                placeholder="Search by title, author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button type="submit" className="ebooks-search-btn">Search</button>
            </form>
            
            <div className="ebooks-filter-controls">
              <select
                className="ebooks-filter-select"
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
              
              <select
                className="ebooks-filter-select"
                value={selectedGenre}
                onChange={(e) => setSelectedGenre(e.target.value)}
              >
                <option value="">All Genres</option>
                {genres.map((genre) => (
                  <option key={genre} value={genre}>{genre}</option>
                ))}
              </select>
              
              {(searchQuery || selectedGenre || selectedCategory) && (
                <button
                  type="button"
                  className="ebooks-clear-filters"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {loadingBrowse ? (
            <div className="ebooks-loading">
              <div className="ebooks-spinner" />
              <p>Loading…</p>
            </div>
          ) : booksWithEbook.length === 0 ? (
            <div className="ebooks-empty">
              <p><strong>No books with e-book version found.</strong></p>
              {(searchQuery || selectedGenre || selectedCategory) ? (
                <>
                  <p>Try clearing your search filters to see all available e-books.</p>
                  <button
                    type="button"
                    className="ebooks-cta"
                    onClick={clearFilters}
                  >
                    Clear filters
                  </button>
                </>
              ) : (
                <>
                  <p>There are currently no e-books available in the library.</p>
                  <p>E-books need to be added by Admin or Author users. Once added, you can purchase or borrow them to read here.</p>
                  <Link to="/homepage" className="ebooks-cta">Browse all books</Link>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="ebooks-results-count">
                Found {booksWithEbook.length} e-book{booksWithEbook.length !== 1 ? 's' : ''}
              </div>
              <ul className="ebooks-list ebooks-list-browse">
                {booksWithEbook.map((book) => {
                  const owned = myBookIds.has(book._id);
                  return (
                    <li key={book._id} className="ebooks-card">
                      <div className="ebooks-card-cover">
                        <img src={book.coverImage?.url || DEFAULT_BOOK_COVER} alt="" onError={(e) => { e.target.onerror = null; e.target.src = DEFAULT_BOOK_COVER; }} />
                        {owned && <span className="ebooks-card-owned">You have it</span>}
                      </div>
                      <div className="ebooks-card-info">
                        <h2>{book.title}</h2>
                        {book.author && <p className="ebooks-card-author">{book.author}</p>}
                        {book.genre && (
                          <span className="ebooks-genre-tag">{book.genre}</span>
                        )}
                        {book.category && (
                          <span className="ebooks-category-tag">{book.category}</span>
                        )}
                        {owned ? (
                          <button
                            type="button"
                            className="ebooks-read-btn"
                            onClick={() => navigate(`/read/${book._id}`)}
                          >
                            Read in my mood
                          </button>
                        ) : (
                          <div className="ebooks-card-actions">
                            <button
                              type="button"
                              className="ebooks-view-btn"
                              onClick={() => navigate(`/books/${book._id}`)}
                            >
                              View & buy to read e-book
                            </button>
                            {book.isForSale && (
                              <button
                                type="button"
                                className="ebooks-add-to-cart-btn ebooks-add-to-cart-btn-with-icon"
                                onClick={() => { addToCart(book, 'ebook'); showToast('Add to cart successfully', 'success'); }}
                                disabled={cart.some((i) => i.lineId === `${book._id}:ebook`)}
                                title={cart.some((i) => i.lineId === `${book._id}:ebook`) ? 'Already in cart' : 'Add to cart'}
                              >
                                {cart.some((i) => i.lineId === `${book._id}:ebook`) ? 'In cart' : <><CartIcon width={16} height={16} className="ebooks-cart-icon" /> Add to cart</>}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default EbooksPage;
