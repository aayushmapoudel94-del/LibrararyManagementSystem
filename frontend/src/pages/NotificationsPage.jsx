import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

const NotificationsPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all'); // 'all' | 'unread'

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }
    try {
      setUser(JSON.parse(userData));
      fetchNotifications();
    } catch {
      navigate('/login');
    }
  }, [navigate, filter]);

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const query = filter === 'unread' ? '?unreadOnly=true' : '';
      const res = await fetch(`${API_URL}/users/me/notifications${query}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setNotifications(data.data);
        const count = data.unreadCount ?? 0;
        setUnreadCount(count);
        window.dispatchEvent(new CustomEvent('notifications-updated', { detail: { unreadCount: count } }));
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (id) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_URL}/users/me/notifications/${id}/read`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) fetchNotifications();
  };

  const markAllAsRead = async () => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${API_URL}/users/me/notifications/read-all`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${token}` }
    });
    if (res.ok) fetchNotifications();
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diff = now - d;
    if (diff < 60000) return 'Just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
    return d.toLocaleDateString();
  };

  const userId = user?._id || user?.id;
  const isUnread = (n) => !n.readBy?.some((r) => String(r?._id || r) === String(userId));

  return (
    <div className="notifications-page">
      <SiteNav isGuest={false} user={user} />
      <main className="notifications-main">
        <div className="notifications-inner">
          <header className="notifications-header">
            <h1>Notifications</h1>
            <p className="notifications-subtitle">
              Stay up to date with your borrows, donations, and more.
            </p>
            <div className="notifications-toolbar">
              <div className="notifications-filters">
                <button
                  className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
                  onClick={() => setFilter('all')}
                >
                  All
                </button>
                <button
                  className={`filter-btn ${filter === 'unread' ? 'active' : ''}`}
                  onClick={() => setFilter('unread')}
                >
                  Unread {unreadCount > 0 && <span className="badge">{unreadCount}</span>}
                </button>
              </div>
              {unreadCount > 0 && (
                <button className="btn-mark-all" onClick={markAllAsRead}>
                  Mark all as read
                </button>
              )}
            </div>
          </header>

          {loading ? (
            <div className="notifications-loading">
              <div className="spinner" />
              <p>Loading notifications...</p>
            </div>
          ) : notifications.length === 0 ? (
            <div className="no-notifications">
              <span className="no-notifications-icon">🔔</span>
              <h2>No notifications yet</h2>
              <p>
                When you borrow books or donate, you&apos;ll see updates here.
              </p>
              <Link to="/homepage" className="btn-primary">
                Browse books
              </Link>
            </div>
          ) : (
            <ul className="notifications-list-page">
              {notifications.map((n) => (
                <li
                  key={n._id}
                  className={`notification-item-page ${isUnread(n) ? 'unread' : ''}`}
                >
                  <Link
                    to={n.link || '/my-library'}
                    className="notification-link"
                    onClick={() => isUnread(n) && markAsRead(n._id)}
                  >
                    <span className="notification-icon">
                      {n.type === 'borrow_confirmed' && ''}
                      {n.type === 'donation_accepted' && ''}
                      {n.type === 'donation_rejected' && ''}
                      {n.type === 'borrow_due_soon' && ''}
                      {!['borrow_confirmed', 'donation_accepted', 'donation_rejected', 'borrow_due_soon'].includes(n.type) && '📌'}
                    </span>
                    <div className="notification-body">
                      <strong>{n.title}</strong>
                      <p>{n.message}</p>
                      <time>{formatDate(n.createdAt)}</time>
                    </div>
                    {isUnread(n) && <span className="unread-dot" />}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default NotificationsPage;
