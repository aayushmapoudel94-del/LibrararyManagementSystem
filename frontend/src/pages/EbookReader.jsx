import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { addContinueReading } from '../utils/continueReading.js';
import './EbookReader.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001').replace(/\/+$/, '') + '/api';

const THEMES = [
  { id: 'light', label: 'Light', bg: '#f5f5dc', readerBg: '#fff' },
  { id: 'dark', label: 'Dark', bg: '#1a1a1a', readerBg: '#2d2d2d' }
];

/** Build PDF viewer URL (strip any existing #fragment so #page= works in Chrome/Edge). */
function buildPdfIframeSrc(baseUrl, page) {
  if (!baseUrl) return '';
  const base = String(baseUrl).split('#')[0];
  const p = Math.max(1, Math.floor(Number(page)) || 1);
  // Hide built-in PDF toolbar/side panes when supported by the browser PDF viewer.
  return `${base}#page=${p}&view=FitH&toolbar=0&navpanes=0&scrollbar=1&pagemode=none`;
}

const EbookReader = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const iframeRef = useRef(null);
  const [book, setBook] = useState(null);
  const [ebookUrl, setEbookUrl] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [noAccess, setNoAccess] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('ebook-theme') || 'light');
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem('ebook-zoom')) || 100);
  const [fullscreen, setFullscreen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(null);
  const [pageInput, setPageInput] = useState('');

  useEffect(() => {
    localStorage.setItem('ebook-theme', theme);
  }, [theme]);
  useEffect(() => {
    localStorage.setItem('ebook-zoom', zoom);
  }, [zoom]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setError('Please log in to read e-books.');
      setLoading(false);
      return;
    }
    if (!id) {
      setError('Book not found.');
      setLoading(false);
      return;
    }
    const fetchAccess = async () => {
      try {
        setLoading(true);
        setError(null);
        setNoAccess(false);
        const res = await fetch(`${API_URL}/books/${id}/ebook-access`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const data = await res.json();
        if (!data.success) {
          setError(data.message || 'Failed to load e-book access');
          return;
        }
        if (data.hasAccess && data.ebookContent?.url) {
          setEbookUrl(data.ebookContent.url);
          setBook({ title: data.title || 'E-book', author: data.author || '' });
          let coverUrl = '';
          try {
            const br = await fetch(`${API_URL}/books/${id}`);
            const bd = await br.json();
            if (bd.success && bd.data?.coverImage?.url) coverUrl = bd.data.coverImage.url;
          } catch {
            /* optional cover for Continue reading */
          }
          addContinueReading({
            bookId: id,
            title: data.title,
            author: data.author,
            coverUrl
          });
        } else {
          setNoAccess(true);
          const bookRes = await fetch(`${API_URL}/books/${id}`);
          const bookData = await bookRes.json();
          if (bookData.success) setBook(bookData.data);
        }
      } catch (err) {
        setError('Failed to load e-book. Check your connection.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchAccess();
  }, [id]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!fullscreen) {
      containerRef.current.requestFullscreen?.();
      setFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const onFsChange = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Listen for PDF page changes from iframe
  useEffect(() => {
    if (!iframeRef.current || !ebookUrl) return;

    const iframe = iframeRef.current;
    const handleMessage = (event) => {
      // Handle messages from PDF.js viewer
      if (event.data && typeof event.data === 'object') {
        if (event.data.type === 'pagechange' && event.data.page) {
          setCurrentPage(event.data.page);
        }
        if (event.data.type === 'pagesloaded' && event.data.totalPages) {
          setTotalPages(event.data.totalPages);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [ebookUrl]);

  const goToPage = (page) => {
    if (!ebookUrl) return;
    const max = totalPages || 9999;
    const pageNum = Math.max(1, Math.min(Number(page) || 1, max));
    setCurrentPage(pageNum);
    // Iframe src updates from state; `key` forces a clean load when Chrome ignores hash-only changes.
  };

  const goToPreviousPage = () => {
    if (currentPage > 1) {
      goToPage(currentPage - 1);
    }
  };

  const goToNextPage = () => {
    goToPage(currentPage + 1);
  };

  const handlePageInputSubmit = (e) => {
    e.preventDefault();
    const raw = String(pageInput).trim();
    const page = raw === '' ? currentPage : parseInt(raw, 10);
    if (!isNaN(page) && page > 0) {
      goToPage(page);
      setPageInput('');
    }
  };

  /** Close reader → user home (browse / dashboard entry). */
  const handleClose = () => {
    navigate('/homepage');
  };

  const currentTheme = THEMES.find((t) => t.id === theme) || THEMES[0];

  if (loading) {
    return (
      <div className="ebook-reader ebook-reader-loading" data-theme={theme}>
        <div className="spinner-large" />
        <p>Opening your e-book…</p>
      </div>
    );
  }

  if (error && !noAccess) {
    const isNoEbookVersion = error.includes('does not have an e-book');
    return (
      <div className="ebook-reader ebook-reader-error" data-theme={theme}>
        <p className="ebook-no-access-title">{isNoEbookVersion ? 'No e-book for this title' : 'Something went wrong'}</p>
        <p>
          {isNoEbookVersion
            ? 'This book does not have an e-book version yet. It may be physical-only, or an e-book PDF has not been added. Ask the library or admin to add an e-book if the title supports it.'
            : error}
        </p>
        <div className="ebook-no-access-actions">
          <button className="btn-back" onClick={() => navigate(`/books/${id}`)}>
            {isNoEbookVersion ? 'View book page' : 'Go to book'}
          </button>
          <button className="btn-back btn-back-secondary" onClick={() => navigate(-1)}>Go Back</button>
        </div>
      </div>
    );
  }

  if (noAccess) {
    return (
      <div className="ebook-reader ebook-reader-error" data-theme={theme}>
        <p className="ebook-no-access-title">E-book access required</p>
        <p>Purchase or borrow this e-book to read it. After payment you will have full access here.</p>
        <div className="ebook-no-access-actions">
          <button className="btn-back" onClick={() => navigate(`/books/${id}`)}>Go to book & pay</button>
          <button className="btn-back btn-back-secondary" onClick={() => navigate(-1)}>Go Back</button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`ebook-reader ebook-reader-with-mood ${fullscreen ? 'ebook-fullscreen' : ''}`}
      data-theme={theme}
      ref={containerRef}
      style={{ '--reader-bg': currentTheme.readerBg, '--reader-outer': currentTheme.bg }}
    >
      <header className="ebook-header">
        <div className="ebook-header-inner">
          <div className="ebook-header-brand">
            <span className="ebook-header-icon" aria-hidden="true">
              <img
                src="/images/logo.png"
                alt=""
                className="ebook-header-logo-img"
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
            </span>
            <div className="ebook-info">
              <span className="ebook-reading-badge">Reading</span>
              <h1>{book?.title || 'E-book'}</h1>
              {book?.author && <p className="ebook-author">{book.author}</p>}
            </div>
          </div>
          <div className="ebook-header-toolbar">
            <div className="ebook-control-cluster" role="group" aria-label="Reader theme">
              <span className="ebook-cluster-label">Theme</span>
              <div className="ebook-theme-btns">
                {THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`ebook-theme-btn ${theme === t.id ? 'active' : ''}`}
                    onClick={() => setTheme(t.id)}
                    title={t.label}
                    aria-label={`Theme: ${t.label}`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="ebook-control-cluster" role="group" aria-label="Zoom">
              <span className="ebook-cluster-label">Zoom</span>
              <div className="ebook-zoom-controls">
                <button type="button" className="ebook-zoom-btn" onClick={() => setZoom((z) => Math.max(75, z - 10))} aria-label="Zoom out">−</button>
                <span className="ebook-zoom-value">{zoom}%</span>
                <button type="button" className="ebook-zoom-btn" onClick={() => setZoom((z) => Math.min(150, z + 10))} aria-label="Zoom in">+</button>
              </div>
            </div>
            <div className="ebook-header-actions">
              <button type="button" className="ebook-btn-ghost" onClick={toggleFullscreen} aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                </svg>
                <span>{fullscreen ? 'Exit' : 'Fullscreen'}</span>
              </button>
              <button type="button" className="btn-close" onClick={handleClose}>
                <span className="btn-close-x">×</span>
                Close
              </button>
            </div>
          </div>
        </div>
      </header>
      <div className="ebook-viewer">
        {ebookUrl ? (
          <div className="ebook-pdf-container">
            <div className="ebook-page-controls">
              <div className="ebook-page-nav">
                <button
                  type="button"
                  className="ebook-page-btn ebook-page-btn-nav"
                  onClick={goToPreviousPage}
                  disabled={currentPage <= 1}
                  aria-label="Previous page"
                >
                  <span className="ebook-page-btn-icon">‹</span>
                  Previous
                </button>
                <div className="ebook-page-info">
                  <form onSubmit={handlePageInputSubmit} className="ebook-page-jump">
                    <span className="ebook-page-label">Page</span>
                    <input
                      type="number"
                      min="1"
                      max={totalPages || 9999}
                      value={pageInput}
                      onChange={(e) => setPageInput(e.target.value)}
                      placeholder={String(currentPage)}
                      className="ebook-page-input"
                      aria-label="Page number"
                    />
                    {totalPages != null && totalPages > 0 ? (
                      <span className="ebook-page-total">of {totalPages}</span>
                    ) : (
                      <span className="ebook-page-unknown" title="Total pages unknown for this file">
                        (scroll to read)
                      </span>
                    )}
                    <button type="submit" className="ebook-page-go-btn" aria-label="Go to page">Go</button>
                  </form>
                </div>
                <button
                  type="button"
                  className="ebook-page-btn ebook-page-btn-nav"
                  onClick={goToNextPage}
                  disabled={totalPages ? currentPage >= totalPages : false}
                  aria-label="Next page"
                >
                  Next
                  <span className="ebook-page-btn-icon">›</span>
                </button>
              </div>
              <p className="ebook-fullbook-note">Scroll inside the viewer to read the full book.</p>
            </div>

            <div
              className="ebook-iframe-shell"
              style={{ transform: `scale(${zoom / 100})`, transformOrigin: 'top center' }}
            >
              <div className="ebook-iframe-wrap">
                <iframe
                  key={`ebook-page-${currentPage}`}
                  ref={iframeRef}
                  src={buildPdfIframeSrc(ebookUrl, currentPage)}
                  title={book?.title || 'E-book — full book'}
                  className="ebook-iframe"
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="ebook-content">
            <p className="ebook-format-label">E-book</p>
            <p>No e-book file available for this book.</p>
            <button className="btn-back" onClick={handleClose}>Go Back</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default EbookReader;
