import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import './UserProfilePage.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';
const API_ORIGIN = API_URL.replace(/\/api\/?$/, '');

function resolveMediaUrl(src) {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  const path = src.startsWith('/') ? src : `/${src}`;
  
  // If API_ORIGIN is just 'http://localhost:3001', it will be attached correctly.
  return `${API_ORIGIN}${path}`;
}

const TAB_ACCOUNT = 'account';
const TAB_PASSWORD = 'password';
const TAB_DANGER = 'danger';

const UserProfilePage = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [profile, setProfile] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState({ name: '', profileImage: '', profileImageFile: null });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }
    try {
      setUser(JSON.parse(userData));
      fetchProfile();
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setProfile(data.data);
        setEditForm({ name: data.data.name, profileImage: data.data.profileImage || '', profileImageFile: null });
        const u = JSON.parse(localStorage.getItem('user') || '{}');
        const updated = { ...u, name: data.data.name, email: data.data.email, profileImage: data.data.profileImage };
        setUser(updated);
        localStorage.setItem('user', JSON.stringify(updated));
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to load profile' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to load profile' });
    } finally {
      setLoading(false);
    }
  };

  // Upload avatar immediately when a file is selected
  const handleAvatarUpload = async (file) => {
    if (!file) return;
    setUploadingAvatar(true);
    setMessage({ type: '', text: '' });
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('name', profile?.name || user?.name || '');
      formData.append('profileImageFile', file);

      const res = await fetch(`${API_URL}/users/me`, {
        method: 'PUT',
        headers: { Authorization: `Bearer ${token}` },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setProfile(data.data);
        setAvatarLoadError(false);
        setUser((prev) => {
          const next = { ...prev, name: data.data.name, profileImage: data.data.profileImage };
          localStorage.setItem('user', JSON.stringify(next));
          return next;
        });
        setEditForm((prev) => ({ ...prev, profileImage: data.data.profileImage || '', profileImageFile: null }));
        setMessage({ type: 'success', text: 'Profile photo updated!' });
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to upload photo' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to upload profile photo' });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const isGoogleUser = !!profile?.googleId;

  const validTabs = useMemo(
    () => (isGoogleUser ? [TAB_ACCOUNT, TAB_DANGER] : [TAB_ACCOUNT, TAB_PASSWORD, TAB_DANGER]),
    [isGoogleUser]
  );

  const rawTab = searchParams.get('tab') || TAB_ACCOUNT;
  const activeTab = validTabs.includes(rawTab) ? rawTab : TAB_ACCOUNT;

  useEffect(() => {
    if (!profile) return;
    if (!validTabs.includes(rawTab)) {
      setSearchParams({ tab: TAB_ACCOUNT }, { replace: true });
    }
  }, [profile, rawTab, validTabs, setSearchParams]);

  const setTab = (tab) => {
    setSearchParams({ tab }, { replace: false });
  };

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    try {
      const token = localStorage.getItem('token');
      
      const formData = new FormData();
      formData.append('name', editForm.name);
      
      if (editForm.profileImageFile) {
        formData.append('profileImageFile', editForm.profileImageFile);
      } else if (editForm.profileImage) {
        // If they just passed a string URL previously
        formData.append('profileImage', editForm.profileImage);
      }

      const res = await fetch(`${API_URL}/users/me`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });
      const data = await res.json();
      if (data.success) {
        setProfile(data.data);
        setUser((prev) => {
          const next = { ...prev, name: data.data.name, profileImage: data.data.profileImage };
          localStorage.setItem('user', JSON.stringify(next));
          return next;
        });
        setMessage({ type: 'success', text: 'Profile updated!' });
        setEditing(false);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to update' });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: 'error', text: 'Failed to update profile' });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setMessage({ type: 'error', text: 'New passwords do not match' });
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      setMessage({ type: 'error', text: 'Password must be at least 6 characters' });
      return;
    }
    setMessage({ type: '', text: '' });
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/users/me/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword
        })
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: 'Password updated!' });
        setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
        setShowPasswordForm(false);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to update password' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to update password' });
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== 'DELETE') return;
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/users/me`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        window.location.href = '/';
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to delete account' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to delete account' });
    }
  };

  if (loading || !user) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p>Loading...</p>
      </div>
    );
  }

  const avatarSrc = resolveMediaUrl(profile?.profileImage || user?.profileImage);
  const initials = (profile?.name?.split(' ').map((n) => n[0]).join('') || 'U').slice(0, 2).toUpperCase();

  const navItems = [
    { id: TAB_ACCOUNT, label: 'Account & profile' },
    ...(!isGoogleUser ? [{ id: TAB_PASSWORD, label: 'Password' }] : []),
    { id: 'privacy', label: 'Privacy & Policy', external: '/privacy' },
    { id: TAB_DANGER, label: 'Danger zone', danger: true }
  ];

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <SiteNav isGuest={false} user={user} />

      <main className="settings-page">
        <h1>Settings</h1>

        <div className="settings-layout">
          <aside className="settings-nav" aria-label="Settings sections">
            <label htmlFor="settings-section" className="settings-nav-label">
              Section
            </label>
            <select
              id="settings-section"
              className="settings-section-select"
              value={activeTab}
              onChange={(e) => setTab(e.target.value)}
            >
              {navItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <nav className="settings-nav-desktop" aria-label="Settings">
              {navItems.map((item) => {
                if (item.external) {
                  return (
                    <Link
                      key={item.id}
                      to={item.external}
                      className="settings-nav-btn external-link"
                    >
                      {item.label}
                    </Link>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`settings-nav-btn${item.danger ? ' danger' : ''}${activeTab === item.id ? ' active' : ''}`}
                    onClick={() => setTab(item.id)}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="settings-panel">
            {message.text && (
              <div
                style={{
                  padding: '12px 16px',
                  borderRadius: 8,
                  marginBottom: '1.5rem',
                  background: message.type === 'success' ? '#d4edda' : '#f8d7da',
                  color: message.type === 'success' ? '#155724' : '#721c24'
                }}
              >
                {message.text}
              </div>
            )}

            {activeTab === TAB_ACCOUNT && (
              <section className="settings-card">
                <h3
                  style={{
                    fontSize: '0.9rem',
                    color: '#888',
                    marginBottom: '1rem',
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em'
                  }}
                >
                  Your account
                </h3>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '1.25rem',
                    marginBottom: '1.5rem',
                    padding: '1rem',
                    background: '#f9fafb',
                    borderRadius: 12,
                    border: '1px solid #eee'
                  }}
                >
                  {/* Clickable avatar with camera overlay */}
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleAvatarUpload(e.target.files[0]);
                      }
                      // Reset so re-selecting same file works
                      e.target.value = '';
                    }}
                  />
                  <button
                    type="button"
                    className="avatar-upload-btn"
                    onClick={() => avatarInputRef.current?.click()}
                    disabled={uploadingAvatar}
                    title="Upload profile photo"
                    aria-label="Upload profile photo"
                  >
                    {avatarSrc && !avatarLoadError ? (
                      <img
                        src={avatarSrc}
                        alt=""
                        className="avatar-upload-img"
                        onError={() => setAvatarLoadError(true)}
                      />
                    ) : (
                      <div className="avatar-upload-initials">
                        {initials}
                      </div>
                    )}
                    <div className="avatar-upload-overlay">
                      {uploadingAvatar ? (
                        <div className="avatar-upload-spinner" />
                      ) : (
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                      )}
                    </div>
                  </button>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <h2 style={{ fontSize: '1.15rem', marginBottom: 4, fontWeight: 600 }}>{profile?.name}</h2>
                    <p style={{ color: '#555', fontSize: '0.95rem', marginBottom: 4 }}>{profile?.email}</p>
                    {profile?.googleId && (
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.8rem',
                          color: '#666',
                          background: '#f0f0f0',
                          padding: '4px 10px',
                          borderRadius: 20
                        }}
                      >
                        <svg width="16" height="16" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                          />
                        </svg>
                        Signed in with Google
                      </span>
                    )}
                    {!profile?.googleId && (
                      <span style={{ fontSize: '0.8rem', color: '#666' }}>Signed in with email</span>
                    )}
                    <p style={{ fontSize: '0.8rem', color: '#888', marginTop: 6 }}>Role: {profile?.role}</p>
                  </div>
                </div>

                {editing ? (
                  <form onSubmit={handleUpdateProfile}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Name</label>
                    <input
                      type="text"
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid #ddd',
                        marginBottom: '1rem'
                      }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="submit"
                        style={{
                          padding: '10px 20px',
                          background: 'var(--color-primary)',
                          color: 'white',
                          border: 'none',
                          borderRadius: 8,
                          cursor: 'pointer',
                          fontWeight: 600
                        }}
                      >
                        Save changes
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false);
                          setEditForm({ name: profile?.name || '', profileImage: profile?.profileImage || '', profileImageFile: null, previewUrl: '' });
                        }}
                        style={{ padding: '10px 20px', background: '#eee', border: 'none', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    style={{
                      padding: '10px 20px',
                      background: 'var(--color-primary)',
                      color: 'white',
                      border: 'none',
                      borderRadius: 8,
                      cursor: 'pointer',
                      fontWeight: 600
                    }}
                  >
                    Edit profile
                  </button>
                )}
              </section>
            )}

            {activeTab === TAB_PASSWORD && !isGoogleUser && (
              <section className="settings-card">
                <h3 style={{ marginBottom: '1rem' }}>Change password</h3>
                {showPasswordForm ? (
                  <form onSubmit={handleChangePassword}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Current password</label>
                    <input
                      type="password"
                      value={passwordForm.currentPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid #ddd',
                        marginBottom: '1rem'
                      }}
                    />
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>New password</label>
                    <input
                      type="password"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                      required
                      minLength={6}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid #ddd',
                        marginBottom: '1rem'
                      }}
                    />
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Confirm new password</label>
                    <input
                      type="password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                      required
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: 8,
                        border: '1px solid #ddd',
                        marginBottom: '1rem'
                      }}
                    />
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button
                        type="submit"
                        style={{
                          padding: '10px 20px',
                          background: 'var(--color-primary)',
                          color: 'white',
                          border: 'none',
                          borderRadius: 8,
                          cursor: 'pointer',
                          fontWeight: 600
                        }}
                      >
                        Update password
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowPasswordForm(false)}
                        style={{ padding: '10px 20px', background: '#eee', border: 'none', borderRadius: 8, cursor: 'pointer' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowPasswordForm(true)}
                    style={{ padding: '10px 20px', background: '#555', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}
                  >
                    Change password
                  </button>
                )}
              </section>
            )}

            {activeTab === TAB_DANGER && (
              <section
                className="settings-card"
                style={{ background: '#fff5f5', border: '1px solid #fecaca', boxShadow: 'none' }}
              >
                <h3 style={{ marginBottom: '0.5rem', color: '#991b1b' }}>Danger zone</h3>
                <p style={{ fontSize: '0.9rem', color: '#666', marginBottom: '1rem' }}>
                  Once you delete your account, there is no going back. All your data will be permanently removed.
                </p>
                <button
                  type="button"
                  onClick={() => setShowDeleteModal(true)}
                  style={{
                    padding: '10px 20px',
                    background: '#dc2626',
                    color: 'white',
                    border: 'none',
                    borderRadius: 8,
                    cursor: 'pointer',
                    fontWeight: 600
                  }}
                >
                  Delete account
                </button>
              </section>
            )}

            <Link to="/homepage" className="settings-back-link">
              ← Back to home
            </Link>
          </div>
        </div>
      </main>

      {showDeleteModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1rem'
          }}
          onClick={() => setShowDeleteModal(false)}
          role="presentation"
        >
          <div
            style={{
              background: 'white',
              borderRadius: 12,
              padding: '1.5rem',
              maxWidth: 400,
              width: '100%'
            }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-labelledby="delete-account-title"
          >
            <h3 id="delete-account-title" style={{ marginBottom: '0.5rem', color: '#991b1b' }}>
              Delete account?
            </h3>
            <p style={{ marginBottom: '1rem', fontSize: '0.95rem', color: '#666' }}>
              This action cannot be undone. Type <strong>DELETE</strong> to confirm.
            </p>
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="Type DELETE"
              style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #ddd', marginBottom: '1rem' }}
            />
            <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowDeleteModal(false)}
                style={{ padding: '10px 20px', background: '#eee', border: 'none', borderRadius: 8, cursor: 'pointer' }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== 'DELETE'}
                style={{
                  padding: '10px 20px',
                  background: deleteConfirm === 'DELETE' ? '#dc2626' : '#ccc',
                  color: 'white',
                  border: 'none',
                  borderRadius: 8,
                  cursor: deleteConfirm === 'DELETE' ? 'pointer' : 'not-allowed',
                  fontWeight: 600
                }}
              >
                Delete account
              </button>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
};

export default UserProfilePage;
