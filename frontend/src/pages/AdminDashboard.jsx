import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { showToast } from '../components/Toast.jsx';
import { getApiBaseUrl } from '../utils/apiBase.js';
import './AdminDashboard.css';

const API_URL = getApiBaseUrl();
const FIXED_THRIFT_PRICE = 50;

/** Monochrome stat icons (black stroke on white tile via CSS) */
function StatIconWrapper({ children, title }) {
  return (
    <div className="stat-icon" title={title} aria-hidden>
      {children}
    </div>
  );
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [pendingAuthors, setPendingAuthors] = useState([]);
  const [loadingAuthors, setLoadingAuthors] = useState(true);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all');
  const [activeTab, setActiveTab] = useState('books');
  const [activityFeed, setActivityFeed] = useState([]);
  const [allReviews, setAllReviews] = useState([]);
  const [allBorrows, setAllBorrows] = useState([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [activityTypeFilter, setActivityTypeFilter] = useState('all');
  const [showAuthorModal, setShowAuthorModal] = useState(false);
  const [selectedAuthor, setSelectedAuthor] = useState(null);

  const fetchNotifications = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/notifications`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data);
        setUnreadCount(data.unreadCount ?? 0);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_URL}/notifications/${id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark as read:', err);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`${API_URL}/notifications/read-all`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      fetchNotifications();
    } catch (err) {
      console.error('Failed to mark all as read:', err);
    }
  };

  const adminId = user?._id || user?.id;

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/admin/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'admin') {
        navigate('/homepage');
        return;
      }
      setUser(parsedUser);
      fetchBooks();
      fetchStats();
      fetchNotifications();
      fetchPendingAuthors();
      fetchActivityData();
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/admin/login');
    }
  }, [navigate]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (showNotifications && !e.target.closest('.notifications-trigger')) {
        setShowNotifications(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [showNotifications]);

  // Auto-refresh notifications every 20 seconds when panel is open
  useEffect(() => {
    if (!showNotifications) return;
    const interval = setInterval(fetchNotifications, 20000);
    return () => clearInterval(interval);
  }, [showNotifications]);

  const fetchBooks = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/admin/all`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();

      if (data.success) {
        setBooks(data.data);
        if (data.stats) {
          setStats(data.stats);
        }
      }
    } catch (error) {
      console.error('Error fetching books:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/admin/stats`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await response.json();

      if (data.success) {
        setStats(data.data);
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchPendingAuthors = async () => {
    try {
      setLoadingAuthors(true);
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/users/admin/authors/pending`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await response.json();
      if (data.success) {
        setPendingAuthors(data.data);
      }
    } catch (err) {
      console.error('Failed to fetch pending authors', err);
    } finally {
      setLoadingAuthors(false);
    }
  };

  const openAuthorModal = (author) => {
    setSelectedAuthor(author);
    setShowAuthorModal(true);
  };

  const closeAuthorModal = () => {
    setShowAuthorModal(false);
    setSelectedAuthor(null);
  };

  const fetchActivityData = async () => {
    setLoadingActivity(true);
    try {
      const token = localStorage.getItem('token');
      const headers = { Authorization: `Bearer ${token}` };
      const [feedRes, reviewsRes, borrowsRes] = await Promise.all([
        fetch(`${API_URL}/notifications/activity-feed?limit=100`, { headers }),
        fetch(`${API_URL}/notifications/admin-reviews?limit=100`, { headers }),
        fetch(`${API_URL}/notifications/admin-borrows?limit=100`, { headers })
      ]);
      const [feedData, reviewsData, borrowsData] = await Promise.all([
        feedRes.json(), reviewsRes.json(), borrowsRes.json()
      ]);
      if (feedData.success) setActivityFeed(feedData.data);
      if (reviewsData.success) setAllReviews(reviewsData.data);
      if (borrowsData.success) setAllBorrows(borrowsData.data);
    } catch (err) {
      console.error('Failed to fetch activity data:', err);
    } finally {
      setLoadingActivity(false);
    }
  };

  const handleApproveAuthor = async (id) => {
    if (!window.confirm('Are you sure you want to approve this author?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/users/admin/authors/${id}/approve`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        showToast('Author approved successfully', 'success');
        fetchPendingAuthors();
        // close modal if open
        setShowAuthorModal(false);
        setSelectedAuthor(null);
      } else {
        showToast(data.message || 'Error approving author', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error approving author', 'error');
    }
  };

  const handleRejectAuthor = async (id) => {
    if (!window.confirm('Are you sure you want to reject this author application?')) return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/users/admin/authors/${id}/reject`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        showToast('Author rejected successfully', 'success');
        fetchPendingAuthors();
        // close modal if open
        setShowAuthorModal(false);
        setSelectedAuthor(null);
      } else {
        showToast(data.message || 'Error rejecting author', 'error');
      }
    } catch (err) {
      console.error(err);
      showToast('Error rejecting author', 'error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/');
  };

  const handleDeleteBook = async (bookId) => {
    if (!window.confirm('Are you sure you want to delete this book?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/${bookId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await response.json();

      if (data.success) {
        alert('Book deleted successfully');
        fetchBooks();
      } else {
        alert('Failed to delete book');
      }
    } catch (error) {
      console.error('Error deleting book:', error);
      alert('Error deleting book');
    }
  };

  const handleApproveBook = async (bookId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/${bookId}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ isApproved: true })
      });

      const data = await response.json();

      if (data.success) {
        alert('Book approved successfully');
        fetchBooks();
      } else {
        alert('Failed to approve book');
      }
    } catch (error) {
      console.error('Error approving book:', error);
      alert('Error approving book');
    }
  };

  const handleToggleThrift = async (book, enableThrift) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/books/${book._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          isThrift: enableThrift,
          thriftPrice: enableThrift ? FIXED_THRIFT_PRICE : 0,
          canBorrowThrift: enableThrift ? true : false
        })
      });

      const data = await response.json();
      if (data.success) {
        showToast(enableThrift ? 'Book marked as thrift' : 'Book removed from thrift', 'success');
        fetchBooks();
      } else {
        showToast(data.message || 'Failed to update thrift status', 'error');
      }
    } catch (error) {
      console.error('Error updating thrift status:', error);
      showToast('Error updating thrift status', 'error');
    }
  };

  const filteredBooks = books.filter(book => {
    const matchesSearch = book.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         book.author.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || book.category === filterCategory;
    
    let matchesStatus = true;
    if (activeFilter === 'available') {
      matchesStatus = book.status === 'available' && book.isApproved;
    } else if (activeFilter === 'borrowed') {
      matchesStatus = book.status === 'borrowed';
    } else if (activeFilter === 'pending') {
      matchesStatus = !book.isApproved;
    }

    return matchesSearch && matchesCategory && matchesStatus;
  });

  if (!user) {
    return (
      <div className="loading-screen">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <header className="admin-header">
        <div className="admin-header-content">
          <h1>Admin Dashboard</h1>
          <div className="admin-header-actions">
            <div className="notifications-trigger">
              <button
                type="button"
                className="btn-notifications"
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications) fetchNotifications();
                }}
                aria-label="Notifications"
              >
                 Notifications
                {unreadCount > 0 && (
                  <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>
                )}
              </button>
              {showNotifications && (
                <div className="notifications-panel">
                  <div className="notifications-panel-header">
                    <h3>Notifications</h3>
                    <div className="notifications-panel-actions">
                      <button type="button" className="btn-refresh-notif" onClick={fetchNotifications} title="Refresh">
                        ↻
                      </button>
                      {unreadCount > 0 && (
                        <button type="button" className="btn-mark-all" onClick={markAllNotificationsRead}>
                          Mark all read
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="notifications-list">
                    {notifications.length === 0 ? (
                      <p className="no-notifications">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => {
                        const isUnread = !n.readBy?.some((r) => String(r?._id || r) === String(adminId));
                        return (
                          <div
                            key={n._id}
                            className={`notification-item ${isUnread ? 'unread' : ''}`}
                          >
                            <p className="notification-message">
                              <strong>{n.title}</strong>
                              <br />
                              {n.message}
                            </p>
                            <small style={{ color: '#888', fontSize: '12px' }}>
                              {new Date(n.createdAt).toLocaleString()}
                            </small>
                            {isUnread && (
                              <button
                                type="button"
                                className="btn-view-notif"
                                onClick={() => markNotificationRead(n._id)}
                              >
                                Mark read
                              </button>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              )}
            </div>
            <span className="admin-greeting">Welcome, {user.name}</span>
            <button onClick={handleLogout} className="btn-logout">Logout</button>
          </div>
        </div>
      </header>

      {stats && (
        <section className="admin-stats">
          <div 
            className={`stat-card ${activeFilter === 'all' ? 'active' : ''}`}
            onClick={() => setActiveFilter('all')}
          >
            <StatIconWrapper title="Total books">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
                <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              </svg>
            </StatIconWrapper>
            <div className="stat-info">
              <div className="stat-number">{stats.total || 0}</div>
              <div className="stat-label">Total Books</div>
            </div>
          </div>
          <div 
            className={`stat-card ${activeFilter === 'available' ? 'active' : ''}`}
            onClick={() => setActiveFilter('available')}
          >
            <StatIconWrapper title="Available copies">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </StatIconWrapper>
            <div className="stat-info">
              <div className="stat-number">{stats.available || 0}</div>
              <div className="stat-label">Available</div>
            </div>
          </div>
          <div 
            className={`stat-card ${activeFilter === 'borrowed' ? 'active' : ''}`}
            onClick={() => setActiveFilter('borrowed')}
          >
            <StatIconWrapper title="Borrowed">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
                <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
              </svg>
            </StatIconWrapper>
            <div className="stat-info">
              <div className="stat-number">{stats.borrowed || 0}</div>
              <div className="stat-label">Borrowed</div>
            </div>
          </div>
          <div 
            className={`stat-card ${activeFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setActiveFilter('pending')}
          >
            <StatIconWrapper title="Pending approval">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </StatIconWrapper>
            <div className="stat-info">
              <div className="stat-number">{stats.pending || 0}</div>
              <div className="stat-label">Pending Approval</div>
            </div>
          </div>
        </section>
      )}

      {stats && (stats.activeBorrows !== undefined || stats.physicalWaitlist !== undefined) && (
        <section className="admin-stats admin-stats-secondary" aria-label="Operations report">
          <div className="stat-card stat-card-report">
            <div className="stat-info">
              <div className="stat-number">{stats.activeBorrows ?? 0}</div>
              <div className="stat-label">Active loans (records)</div>
            </div>
          </div>
          <div className="stat-card stat-card-report">
            <div className="stat-info">
              <div className="stat-number">{stats.completedPurchases ?? 0}</div>
              <div className="stat-label">Completed purchases</div>
            </div>
          </div>
          <div className="stat-card stat-card-report">
            <div className="stat-info">
              <div className="stat-number">{stats.physicalWaitlist ?? 0}</div>
              <div className="stat-label">Physical waitlist</div>
            </div>
          </div>
        </section>
      )}

      <section className="admin-actions" style={{display:'flex',alignItems:'center',gap:'1rem',flexWrap:'wrap'}}>
        <button onClick={() => navigate('/admin/books/add')} className="btn-primary">
          + Add New Book
        </button>
        <button onClick={() => navigate('/admin/books/add')} className="btn-primary">
          + Add Thrift Book (50)
        </button>
        <div className="admin-tabs">
          <button
            className={`admin-tab-btn ${activeTab === 'books' ? 'active' : ''}`}
            onClick={() => setActiveTab('books')}
          >📚 Books & Authors</button>
          <button
            className={`admin-tab-btn ${activeTab === 'activity' ? 'active' : ''}`}
            onClick={() => { setActiveTab('activity'); fetchActivityData(); }}
          >📊 Activity Feed</button>
          <button
            className={`admin-tab-btn ${activeTab === 'reviews' ? 'active' : ''}`}
            onClick={() => { setActiveTab('reviews'); fetchActivityData(); }}
          >⭐ Reviews</button>
          <button
            className={`admin-tab-btn ${activeTab === 'borrows' ? 'active' : ''}`}
            onClick={() => { setActiveTab('borrows'); fetchActivityData(); }}
          >📖 Borrows</button>
        </div>
      </section>
      {/* Author details modal */}
      {showAuthorModal && selectedAuthor && (
        <div className="modal-overlay" onClick={closeAuthorModal}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>Author Application Details</h3>
              <button className="btn-delete" onClick={closeAuthorModal}>Close</button>
            </div>
            <div className="modal-body">
              <p><strong>Name:</strong> {selectedAuthor.name}</p>
              <p><strong>Email:</strong> {selectedAuthor.email}</p>
              <p><strong>Pen name:</strong> {selectedAuthor.authorProfile?.penName || '-'}</p>
              <p><strong>Applied at:</strong> {selectedAuthor.authorProfile?.appliedAt ? new Date(selectedAuthor.authorProfile.appliedAt).toLocaleString() : '-'}</p>
              {selectedAuthor.authorProfile?.bio && <p><strong>Bio:</strong> {selectedAuthor.authorProfile.bio}</p>}
              {selectedAuthor.authorProfile?.documentUrl && (
                <p><strong>Document:</strong> <a href={selectedAuthor.authorProfile.documentUrl} target="_blank" rel="noreferrer">Open document</a></p>
              )}
            </div>
            <div className="modal-actions">
              <button className="btn-approve" onClick={() => handleApproveAuthor(selectedAuthor._id)}>Approve</button>
              <button className="btn-delete" onClick={() => handleRejectAuthor(selectedAuthor._id)}>Reject</button>
              <button className="btn-secondary" onClick={closeAuthorModal}>Close</button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'books' && (<>
      <section className="admin-books-section" style={{marginBottom: '2rem'}}>
        <div className="section-header">
          <h2>Pending Author Requests</h2>
        </div>
        
        {loadingAuthors ? (
          <div className="loading-books">
            <div className="spinner"></div>
            <p>Loading author requests...</p>
          </div>
        ) : pendingAuthors.length === 0 ? (
          <div className="no-books">
            <p>No pending author requests.</p>
          </div>
        ) : (
          <div className="books-table">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Pen Name</th>
                  <th>Document</th>
                  <th>Applied At</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingAuthors.map((author) => (
                  <tr key={author._id}>
                    <td>{author.name}</td>
                    <td>{author.email}</td>
                    <td>{author.authorProfile?.penName || '-'}</td>
                    <td>
                      {author.authorProfile?.documentUrl ? (
                        <a href={author.authorProfile.documentUrl} target="_blank" rel="noreferrer" className="doc-link">
                          {author.authorProfile.documentName || 'View file'}
                        </a>
                      ) : '-'}
                    </td>
                    <td>{author.authorProfile?.appliedAt ? new Date(author.authorProfile.appliedAt).toLocaleDateString() : '-'}</td>
                    <td>
                      <div className="action-buttons">
                        <button
                          onClick={() => openAuthorModal(author)}
                          className="btn-view"
                        >
                          View
                        </button>
                        <button
                          onClick={() => handleApproveAuthor(author._id)}
                          className="btn-approve"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => handleRejectAuthor(author._id)}
                          className="btn-delete"
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-books-section">
        <div className="section-header">
          <h2>Book Management {activeFilter !== 'all' && `(${activeFilter.charAt(0).toUpperCase() + activeFilter.slice(1)})`}</h2>
          <div className="filters">
            <input
              type="text"
              placeholder="Search books..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              className="filter-select"
            >
              <option value="all">All Categories</option>
              <option value="Fiction">Fiction</option>
              <option value="Non-Fiction">Non-Fiction</option>
              <option value="Academic">Academic</option>
              <option value="Reference">Reference</option>
              <option value="Magazine">Magazine</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="loading-books">
            <div className="spinner"></div>
            <p>Loading books...</p>
          </div>
        ) : filteredBooks.length === 0 ? (
          <div className="no-books">
            <p>No books found.</p>
          </div>
        ) : (
          <div className="books-table">
            <table>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Author</th>
                  <th>Category</th>
                  <th>Status</th>
                  <th>Thrift</th>
                  {activeFilter === 'borrowed' && <th>Borrowed By</th>}
                  <th>Approved</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBooks.map((book) => (
                  <tr key={book._id}>
                    <td>{book.title}</td>
                    <td>{book.author}</td>
                    <td>{book.category}</td>
                    <td>
                      <span className={`status-badge status-${book.status}`}>
                        {book.status}
                      </span>
                    </td>
                    <td>
                      {book.isThrift ? (
                        <span className="status-badge status-approved">♻️ 50</span>
                      ) : (
                        <span className="status-badge status-pending">No</span>
                      )}
                    </td>
                    {activeFilter === 'borrowed' && (
                      <td>
                        {book.currentBorrows && book.currentBorrows.length > 0 ? (
                          <div className="borrower-info">
                            {book.currentBorrows.map((b, idx) => (
                              <div key={b._id} className="borrower-item">
                                <strong>{b.borrowerName || b.user?.name}</strong>
                                <br />
                                <small>{b.borrowerEmail || b.user?.email}</small>
                                {idx < book.currentBorrows.length - 1 && <hr />}
                              </div>
                            ))}
                          </div>
                        ) : (
                          'N/A'
                        )}
                      </td>
                    )}
                    <td>
                      {book.isApproved ? (
                        <span className="status-badge status-approved">✓ Approved</span>
                      ) : (
                        <span className="status-badge status-pending">⏳ Pending</span>
                      )}
                    </td>
                    <td>
                      <div className="action-buttons">
                        <button
                          onClick={() => navigate(`/admin/books/${book._id}`)}
                          className="btn-view"
                        >
                          View Details
                        </button>
                        {book.isApproved && (
                          <button
                            onClick={() => handleToggleThrift(book, !book.isThrift)}
                            className={book.isThrift ? 'btn-delete' : 'btn-approve'}
                          >
                            {book.isThrift ? 'Remove Thrift' : 'Mark Thrift'}
                          </button>
                        )}
                        {!book.isApproved && (
                          <button
                            onClick={() => handleApproveBook(book._id)}
                            className="btn-approve"
                          >
                            Approve
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteBook(book._id)}
                          className="btn-delete"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      </>)}

      {/* ===== ACTIVITY TAB ===== */}
      {activeTab === 'activity' && (
      <section className="admin-books-section">
        <div className="section-header" style={{marginBottom:'1rem'}}>
          <h2>Live Activity Feed</h2>
          <div style={{display:'flex',gap:'0.5rem',alignItems:'center',flexWrap:'wrap'}}>
            <select value={activityTypeFilter} onChange={e=>setActivityTypeFilter(e.target.value)} className="filter-select">
              <option value="all">All Types</option>
              <option value="book_borrowed">📥 Borrows</option>
              <option value="book_returned">📤 Returns</option>
              <option value="book_reviewed">⭐ Reviews</option>
              <option value="book_submitted">📚 Books Submitted</option>
              <option value="author_added_book">✍️ Author Added Book</option>
              <option value="donation_submitted">🎁 Donations</option>
            </select>
            <button className="btn-primary" style={{padding:'0.4rem 1rem',fontSize:'0.85rem'}} onClick={fetchActivityData}>↻ Refresh</button>
          </div>
        </div>
        {loadingActivity ? (
          <div className="loading-books"><div className="spinner"></div><p>Loading activity...</p></div>
        ) : (
          <div className="activity-feed-list">
            {activityFeed.filter(a => activityTypeFilter === 'all' || a.type === activityTypeFilter).length === 0
              ? <div className="no-books"><p>No activity found.</p></div>
              : activityFeed.filter(a => activityTypeFilter === 'all' || a.type === activityTypeFilter).map(item => {
                const typeMap = {
                  book_borrowed: {icon:'📥', color:'#3b82f6', label:'Borrowed'},
                  book_returned: {icon:'📤', color:'#10b981', label:'Returned'},
                  book_reviewed: {icon:'⭐', color:'#f59e0b', label:'Review'},
                  book_submitted: {icon:'📚', color:'#8b5cf6', label:'Submitted'},
                  author_added_book: {icon:'✍️', color:'#6366f1', label:'Added Book'},
                  donation_submitted: {icon:'🎁', color:'#ec4899', label:'Donation'},
                  author_approved: {icon:'✅', color:'#10b981', label:'Approved'},
                  author_rejected: {icon:'❌', color:'#ef4444', label:'Rejected'},
                };
                const t = typeMap[item.type] || {icon:'🔔', color:'#6b7280', label: item.type};
                return (
                  <div key={item._id} className="activity-feed-item">
                    <div className="activity-feed-icon" style={{background: t.color+'22', color: t.color}}>{t.icon}</div>
                    <div className="activity-feed-body">
                      <div className="activity-feed-title">
                        <span className="activity-type-badge" style={{background:t.color+'22',color:t.color}}>{t.label}</span>
                        <strong>{item.title}</strong>
                      </div>
                      <p className="activity-feed-msg">{item.message}</p>
                      {item.fromUser && <small className="activity-feed-user">👤 {item.fromUser.name} &lt;{item.fromUser.email}&gt; · {item.fromUser.role}</small>}
                      {item.book && <small className="activity-feed-book">📖 {item.book.title} by {item.book.author}</small>}
                    </div>
                    <div className="activity-feed-time">{new Date(item.createdAt).toLocaleString()}</div>
                  </div>
                );
              })}
          </div>
        )}
      </section>
      )}

      {/* ===== REVIEWS TAB ===== */}
      {activeTab === 'reviews' && (
      <section className="admin-books-section">
        <div className="section-header">
          <h2>All Book Reviews</h2>
          <button className="btn-primary" style={{padding:'0.4rem 1rem',fontSize:'0.85rem'}} onClick={fetchActivityData}>↻ Refresh</button>
        </div>
        {loadingActivity ? (
          <div className="loading-books"><div className="spinner"></div><p>Loading reviews...</p></div>
        ) : allReviews.length === 0 ? (
          <div className="no-books"><p>No reviews yet.</p></div>
        ) : (
          <div className="books-table">
            <table>
              <thead><tr>
                <th>User</th><th>Book</th><th>Rating</th><th>Comment</th><th>Date</th>
              </tr></thead>
              <tbody>
                {allReviews.map(r => (
                  <tr key={r._id}>
                    <td>
                      <strong>{r.user?.name || '—'}</strong><br/>
                      <small style={{color:'#888'}}>{r.user?.email}</small>
                    </td>
                    <td>
                      <strong>{r.book?.title || '—'}</strong><br/>
                      <small style={{color:'#888'}}>{r.book?.author}</small>
                    </td>
                    <td>
                      <span style={{color:'#f59e0b',fontSize:'1.1rem',letterSpacing:'1px'}}>
                        {'★'.repeat(r.rating)}{'☆'.repeat(5-r.rating)}
                      </span>
                      <span style={{marginLeft:'0.4rem',fontWeight:700}}>{r.rating}/5</span>
                    </td>
                    <td style={{maxWidth:'260px',color: r.comment ? '#222':'#aaa',fontStyle: r.comment ? 'normal':'italic'}}>
                      {r.comment || 'No comment'}
                    </td>
                    <td><small>{new Date(r.createdAt).toLocaleDateString()}</small></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}

      {/* ===== BORROWS TAB ===== */}
      {activeTab === 'borrows' && (
      <section className="admin-books-section">
        <div className="section-header">
          <h2>All Borrow Records</h2>
          <button className="btn-primary" style={{padding:'0.4rem 1rem',fontSize:'0.85rem'}} onClick={fetchActivityData}>↻ Refresh</button>
        </div>
        {loadingActivity ? (
          <div className="loading-books"><div className="spinner"></div><p>Loading borrows...</p></div>
        ) : allBorrows.length === 0 ? (
          <div className="no-books"><p>No borrow records yet.</p></div>
        ) : (
          <div className="books-table">
            <table>
              <thead><tr>
                <th>User</th><th>Book</th><th>Contact</th><th>Status</th><th>Borrowed</th><th>Due / Returned</th>
              </tr></thead>
              <tbody>
                {allBorrows.map(b => (
                  <tr key={b._id}>
                    <td>
                      <strong>{b.borrowerName || b.user?.name || '—'}</strong><br/>
                      <small style={{color:'#888'}}>{b.user?.email}</small>
                    </td>
                    <td>
                      <strong>{b.book?.title || '—'}</strong><br/>
                      <small style={{color:'#888'}}>{b.book?.author}</small>
                    </td>
                    <td>
                      <small>{b.borrowerEmail}</small><br/>
                      <small>{b.borrowerPhone}</small>
                    </td>
                    <td>
                      <span className={`status-badge status-${b.status}`}>{b.status}</span>
                    </td>
                    <td><small>{b.borrowDate ? new Date(b.borrowDate).toLocaleDateString() : '—'}</small></td>
                    <td>
                      {b.status === 'returned'
                        ? <small style={{color:'#10b981'}}>Returned: {b.returnDate ? new Date(b.returnDate).toLocaleDateString() : '—'}</small>
                        : <small style={{color: b.dueDate && new Date(b.dueDate) < new Date() ? '#ef4444':'#f59e0b'}}>
                            Due: {b.dueDate ? new Date(b.dueDate).toLocaleDateString() : '—'}
                          </small>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      )}
    </div>
  );
};

export default AdminDashboard;
