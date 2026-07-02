import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { showToast } from './Toast';
import { useCart } from '../context/CartContext';
import CartIcon from './CartIcon';
import { getApiBaseUrl, getApiOrigin } from '../utils/apiBase.js';

/**
 * Shared site navbar. Use isGuest=true on landing/login/signup; pass user for logged-in nav.
 * Hamburger menu on right for logged-in users: User Profile Management.
 * transparent: hero-style pages — nav is clear at top, solid black after scroll (see LandingPage).
 */
const SiteNav = ({ isGuest = true, user = null, transparent = false }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isScrolled, setIsScrolled] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [communityDropdownOpen, setCommunityDropdownOpen] = useState(false);
  const [donateDropdownOpen, setDonateDropdownOpen] = useState(false);
  const [authorDropdownOpen, setAuthorDropdownOpen] = useState(false);
  const menuRef = useRef(null);
  const notificationsPanelRef = useRef(null);
  const communityDropdownRef = useRef(null);
  const donateDropdownRef = useRef(null);
  const authorDropdownRef = useRef(null);
  const { cartCount } = useCart();
  const API_BASE = getApiBaseUrl();
  const API_ORIGIN_MEDIA = getApiOrigin();
  const resolveUserImageUrl = (src) => {
    if (!src || typeof src !== 'string') return '';
    if (/^https?:\/\//i.test(src)) return src;
    const path = src.startsWith('/') ? src : `/${src}`;
    return `${API_ORIGIN_MEDIA}${path}`;
  };
  const userAvatarUrl = user ? resolveUserImageUrl(user.profileImage) : '';

  const useSolidNav = !transparent || isScrolled;

  const fetchUnreadCount = () => {
    if (!isGuest && user) {
      const token = localStorage.getItem('token');
      if (token) {
        fetch(`${API_BASE}/users/me/notifications?limit=1`, {
          headers: { Authorization: `Bearer ${token}` }
        })
          .then((r) => r.json())
          .then((d) => d.success && setUnreadCount(d.unreadCount ?? 0))
          .catch(() => {});
      }
    }
  };

  useEffect(() => { fetchUnreadCount(); }, [isGuest, user]);

  useEffect(() => {
    const onUpdate = () => fetchUnreadCount();
    window.addEventListener('notifications-updated', onUpdate);
    return () => window.removeEventListener('notifications-updated', onUpdate);
  }, [isGuest, user]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (notificationsPanelRef.current && !notificationsPanelRef.current.contains(e.target) && !e.target.closest('.site-nav-notification-btn')) {
        setNotificationsOpen(false);
      }
      if (communityDropdownRef.current && !communityDropdownRef.current.contains(e.target)) {
        setCommunityDropdownOpen(false);
      }
      if (donateDropdownRef.current && !donateDropdownRef.current.contains(e.target)) {
        setDonateDropdownOpen(false);
      }
      if (authorDropdownRef.current && !authorDropdownRef.current.contains(e.target)) {
        setAuthorDropdownOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape') setNotificationsOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, []);

  useEffect(() => {
    if (!transparent) return;
    const handleScroll = () => setIsScrolled(window.scrollY > 10);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [transparent]);

  const handleLogout = () => {
    showToast('Logged out successfully', 'info');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setTimeout(() => { window.location.href = '/'; }, 400);
  };

  const fetchNotifications = async () => {
    if (isGuest || !user) return;
    try {
      setNotificationsLoading(true);
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_BASE}/users/me/notifications?limit=20`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data || []);
        const count = data.unreadCount ?? 0;
        setUnreadCount(count);
        window.dispatchEvent(new CustomEvent('notifications-updated', { detail: { unreadCount: count } }));
      }
    } catch {
      // ignore fetch failures in nav panel
    } finally {
      setNotificationsLoading(false);
    }
  };

  const markNotificationRead = async (id) => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_BASE}/users/me/notifications/${id}/read`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) fetchNotifications();
    } catch {
      // ignore mark read errors in nav panel
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) return;
      const res = await fetch(`${API_BASE}/users/me/notifications/read-all`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) fetchNotifications();
    } catch {
      // ignore mark all errors in nav panel
    }
  };

  const userId = user?._id || user?.id;
  const isNotificationUnread = (n) => !n.readBy?.some((r) => String(r?._id || r) === String(userId));

  const openNotificationsPanel = () => {
    setNotificationsOpen(true);
    fetchNotifications();
  };

  useEffect(() => {
    if (!notificationsOpen) return;
    const interval = setInterval(fetchNotifications, 20000);
    return () => clearInterval(interval);
  }, [notificationsOpen, isGuest, user]);

  const goToNotificationTarget = (n) => {
    if (isNotificationUnread(n)) markNotificationRead(n._id);
    setNotificationsOpen(false);
    window.location.href = n.link || '/my-library';
  };

  const formatNotificationDate = (dateStr) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now - d;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return d.toLocaleDateString();
  };

  const navClassName = [
    'site-nav',
    transparent && 'site-nav--overlay',
    transparent && useSolidNav && 'site-nav--solid',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <nav className={navClassName} aria-label="Main">
      <div className="site-nav-inner">
        <Link to={isGuest ? "/" : "/homepage"} className="site-logo">
          <img
            src="/images/logo.png"
            alt="BookNest Library"
            className="site-logo-img"
            onError={(e) => {
              e.target.onerror = null;
              e.target.style.display = 'none';
              const fb = e.target.nextElementSibling;
              if (fb) fb.style.display = 'flex';
            }}
          />
          <span className="site-logo-fallback" style={{ display: 'none' }}>
            <span className="site-logo-icon" aria-hidden="true">
              <img
                src="/images/logo.png"
                alt=""
                className="site-logo-icon-img"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            </span>
            <span className="site-logo-text">BookNest</span>
          </span>
        </Link>

        <ul className="site-nav-links">
          {isGuest ? (
            <>
              <li><Link to="/">Home</Link></li>
              <li><a href="/#features">Features</a></li>
              <li><Link to="/about">About</Link></li>
            </>
          ) : (
            <>
              <li><Link to="/homepage">Home</Link></li>
              <li><Link to="/my-library">My Library</Link></li>
              <li className="community-dropdown-wrapper" ref={communityDropdownRef}>
                <button 
                  className="community-dropdown-btn"
                  onClick={() => setCommunityDropdownOpen(!communityDropdownOpen)}
                >
                  Community ▼
                </button>
                {communityDropdownOpen && (
                  <ul className="community-dropdown-menu">
                    <li><Link to="/ask-author" onClick={() => setCommunityDropdownOpen(false)}>Ask the Author</Link></li>
                    <li><Link to="/forum" onClick={() => setCommunityDropdownOpen(false)}>Forum</Link></li>
                  </ul>
                )}
              </li>
              <li className="community-dropdown-wrapper" ref={donateDropdownRef}>
                <button
                  className="community-dropdown-btn"
                  onClick={() => setDonateDropdownOpen(!donateDropdownOpen)}
                >
                  Donate ▼
                </button>
                {donateDropdownOpen && (
                  <ul className="community-dropdown-menu">
                    <li><Link to="/donate" onClick={() => setDonateDropdownOpen(false)}>Donate Book</Link></li>
                    <li><Link to="/thrift-books" onClick={() => setDonateDropdownOpen(false)}>Thrift Books (50)</Link></li>
                  </ul>
                )}
              </li>
              {user?.role === 'author' && (
                <li className="community-dropdown-wrapper" ref={authorDropdownRef}>
                  <button 
                    className="community-dropdown-btn"
                    onClick={() => setAuthorDropdownOpen(!authorDropdownOpen)}
                  >
                    Author ▼
                  </button>
                  {authorDropdownOpen && (
                    <ul className="community-dropdown-menu">
                      <li><Link to="/author/dashboard" onClick={() => setAuthorDropdownOpen(false)}>Dashboard</Link></li>
                      <li><Link to="/author/add-book" onClick={() => setAuthorDropdownOpen(false)}>Add Book</Link></li>
                      <li><Link to="/author/questions" onClick={() => setAuthorDropdownOpen(false)}>Reader Questions</Link></li>
                    </ul>
                  )}
                </li>
              )}
              {user?.role !== 'author' && (
                <li><Link to="/become-author">Become Author</Link></li>
              )}
              {user?.role === 'admin' && (
                <li><Link to="/admin/dashboard">Admin</Link></li>
              )}
              <li><Link to="/about">About</Link></li>
            </>
          )}
        </ul>

        <div className="site-nav-actions">
          {isGuest ? (
            <>
              <Link to="/login" className="btn-nav btn-nav-outline">Log In</Link>
              <Link to="/signup" className="btn-nav btn-nav-primary">Sign Up</Link>
            </>
          ) : (
            <div className="site-user-menu-wrapper" ref={menuRef}>
              <div className="site-user-right-icons">
                <Link to="/cart" className="site-nav-icon-btn" aria-label="Cart" title="View cart">
                  <CartIcon width={20} height={20} />
                  {cartCount > 0 && <span className="site-nav-notification-badge">{cartCount > 99 ? '99+' : cartCount}</span>}
                </Link>
                <button
                  type="button"
                  className="site-nav-icon-btn site-nav-notification-btn"
                  aria-label="Notifications"
                  title="Notifications"
                  onClick={() => {
                    if (notificationsOpen) {
                      setNotificationsOpen(false);
                    } else {
                      openNotificationsPanel();
                    }
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                  {unreadCount > 0 && <span className="site-nav-notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
                </button>
                <button
                  type="button"
                  className="site-user-menu-trigger"
                  onClick={() => setMenuOpen(!menuOpen)}
                  aria-label="User menu"
                  title="Open user menu"
                >
                  {user?.profileImage ? (
                    <img src={userAvatarUrl} alt="" className="site-user-avatar site-user-menu-avatar" />
                  ) : (
                    <span className="site-user-avatar site-user-avatar-initials site-user-menu-avatar">
                      {(user?.name?.split(' ').map(n => n[0]).join('') || 'U').slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <svg className={`site-user-dropdown-arrow ${menuOpen ? 'open' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
                </button>
              </div>

              {menuOpen && (
                <div className="site-user-menu-dropdown">
                  <Link to="/settings" className="site-user-menu-header site-user-menu-account" onClick={() => setMenuOpen(false)} style={{ textDecoration: 'none', color: 'inherit', display: 'flex', alignItems: 'center', padding: '12px 16px', transition: 'background-color 0.2s', borderRadius: '8px' }} onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f1f5f9'} onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}>
                    <div className="site-user-menu-avatar-large">
                      {user?.profileImage ? (
                        <img src={userAvatarUrl} alt="" />
                      ) : (
                        <span>{(user?.name?.split(' ').map(n => n[0]).join('') || 'U').slice(0, 2).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="site-user-menu-info" style={{ flex: 1 }}>
                      <strong>{user?.name || 'User'}</strong>
                      <span>{user?.email || ''}</span>
                      <span className="site-user-menu-role">
                        <span className={`info-badge badge-${user?.role || 'user'}`}>{user?.role || 'user'}</span>
                      </span>
                      <span className="site-user-menu-member">
                        Member since {user?.createdAt
                          ? new Date(user.createdAt).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                          : '—'}
                      </span>
                    </div>
                  </Link>
                  <div className="site-user-menu-divider" />
                  <div className="site-user-menu-section">
                    <span className="site-user-menu-section-title">Account &amp; navigation</span>
                    <Link to="/homepage" className="site-user-menu-item" onClick={() => { setMenuOpen(false); showToast('Switched to User Dashboard', 'info'); }}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                      User Dashboard
                    </Link>
                    {user?.role === 'author' && (
                      <Link to="/author/dashboard" className="site-user-menu-item site-user-menu-item-highlight" onClick={() => { setMenuOpen(false); showToast('Welcome to Author Dashboard', 'success'); }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>
                        Author Dashboard
                      </Link>
                    )}
                    {user?.role === 'admin' && (
                      <Link to="/admin/dashboard" className="site-user-menu-item site-user-menu-item-highlight" onClick={() => { setMenuOpen(false); showToast('Welcome to Admin Dashboard', 'success'); }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 3v2"/><path d="M12 19v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M3 12h2"/><path d="M19 12h2"/><path d="m4.93 19.07 1.41-1.41"/><path d="m17.66 6.34 1.41-1.41"/><circle cx="12" cy="12" r="4"/></svg>
                        Admin Dashboard
                      </Link>
                    )}
                    <Link to="/settings" className="site-user-menu-item" onClick={() => setMenuOpen(false)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                      Settings
                    </Link>
                    <button
                      type="button"
                      className="site-user-menu-item"
                      onClick={() => {
                        setMenuOpen(false);
                        openNotificationsPanel();
                      }}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
                      Notifications {unreadCount > 0 && <span className="menu-badge">{unreadCount}</span>}
                    </button>
                    <Link to="/my-library" className="site-user-menu-item" onClick={() => setMenuOpen(false)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                      My Library
                    </Link>
                    <Link to="/e-books" className="site-user-menu-item" onClick={() => setMenuOpen(false)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                      E-books
                    </Link>
                    <Link to="/donate" className="site-user-menu-item" onClick={() => setMenuOpen(false)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 12v10H4V12"/><path d="M12 2v20"/><path d="m2 12 10-10 10 10"/></svg>
                      Donate
                    </Link>
                    <Link to="/thrift-books" className="site-user-menu-item" onClick={() => setMenuOpen(false)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 7h-9"/><path d="M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/></svg>
                      Thrift Books (50)
                    </Link>
                  </div>
                  <div className="site-user-menu-divider" />
                  <button type="button" className="site-user-menu-item site-user-menu-logout" onClick={handleLogout}>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
                    Log out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
      {!isGuest && notificationsOpen && (
        <div className="site-notification-drawer-overlay" role="presentation" onClick={() => setNotificationsOpen(false)}>
          <aside
            className="site-notification-drawer"
            ref={notificationsPanelRef}
            role="dialog"
            aria-label="Notifications drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="site-notification-drawer-header">
              <div>
                <h3>Notifications</h3>
                <p>Stay updated in real time</p>
              </div>
              <button type="button" className="site-notification-drawer-close" onClick={() => setNotificationsOpen(false)} aria-label="Close notifications" title="Close notifications panel">
                ×
              </button>
            </div>

            <div className="site-notification-drawer-actions">
              <button type="button" className="site-notification-drawer-refresh" onClick={fetchNotifications} disabled={notificationsLoading} title="Refresh notifications">
                Refresh
              </button>
              {unreadCount > 0 && (
                <button type="button" className="site-notification-drawer-mark-all" onClick={markAllNotificationsRead} title="Mark all notifications as read">
                  Mark all read
                </button>
              )}
            </div>

            <div className="site-notification-drawer-list">
              {notificationsLoading ? (
                <p className="site-notification-empty">Loading notifications...</p>
              ) : notifications.length === 0 ? (
                <p className="site-notification-empty">No notifications yet.</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n._id}
                    type="button"
                    className={`site-notification-item ${isNotificationUnread(n) ? 'unread' : ''}`}
                    onClick={() => goToNotificationTarget(n)}
                  >
                    <div className="site-notification-item-top">
                      <strong>{n.title}</strong>
                      {isNotificationUnread(n) && <span className="site-notification-unread-dot" />}
                    </div>
                    <p>{n.message}</p>
                    <time>{formatNotificationDate(n.createdAt)}</time>
                  </button>
                ))
              )}
            </div>
          </aside>
        </div>
      )}
    </nav>
  );
};

export default SiteNav;
