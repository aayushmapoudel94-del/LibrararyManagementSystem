import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { showToast } from '../components/Toast.jsx';
import { fetchWithAuth } from '../utils/fetchWithAuth.js';
import './BecomeAuthorPage.css';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';
const API_URL = `${API_BASE}/api`;

const BecomeAuthorPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    penName: '',
    bio: '',
    website: '',
    twitter: '',
    linkedin: '',
    goodreads: ''
  });
  const [documentFile, setDocumentFile] = useState(null);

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
      if (role === 'author') {
        navigate('/author/dashboard', { replace: true });
        return;
      }
      if (role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      setUser(parsedUser);
      const profile = parsedUser.authorProfile || {};
      setFormData(prev => ({
        ...prev,
        penName: prev.penName || profile.penName || parsedUser.name || '',
        bio: profile.bio || '',
        website: profile.website || '',
        twitter: profile.socialLinks?.twitter || '',
        linkedin: profile.socialLinks?.linkedin || '',
        goodreads: profile.socialLinks?.goodreads || ''
      }));

      // Fetch fresh user data to check for accurate pending status
      fetchFreshUserData(token);
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  const fetchFreshUserData = async (token) => {
    try {
      const response = await fetch(`${API_URL}/users/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        if (data.success) {
          setUser(data.data);
          localStorage.setItem('user', JSON.stringify(data.data));
          const profile = data.data.authorProfile || {};
          setFormData(prev => ({
            ...prev,
            penName: prev.penName || profile.penName || data.data.name || '',
            bio: profile.bio || '',
            website: profile.website || '',
            twitter: profile.socialLinks?.twitter || '',
            linkedin: profile.socialLinks?.linkedin || '',
            goodreads: profile.socialLinks?.goodreads || ''
          }));
        }
      }
    } catch (err) {
      console.error('Failed to fetch fresh user data:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setError('');
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0] || null;
    setDocumentFile(file);
    setError('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (!formData.penName?.trim()) {
      setError('Pen name is required');
      setLoading(false);
      return;
    }

    if (!documentFile) {
      setError('Please upload one valid proof document');
      setLoading(false);
      return;
    }

    try {
      const body = new FormData();
      body.append('penName', formData.penName);
      body.append('bio', formData.bio);
      body.append('website', formData.website);
      body.append('twitter', formData.twitter);
      body.append('linkedin', formData.linkedin);
      body.append('goodreads', formData.goodreads);
      body.append('authorDocument', documentFile);

      const response = await fetchWithAuth(`${API_URL}/users/become-author`, {
        method: 'POST',
        body
      });

      // Check if response is 401 or 403 - fetchWithAuth will handle the redirect
      if (response.status === 401 || response.status === 403) {
        return;
      }

      const data = await response.json();

      if (data.success) {
        localStorage.setItem('user', JSON.stringify(data.data));
        showToast(data.message || 'Your author application has been submitted and is pending admin approval.', 'success');
        navigate('/homepage');
      } else {
        setError(data.message || 'Failed to register as author');
      }
    } catch (err) {
      console.error(err);
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="loading-screen become-author-loading">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  const isPending = user?.authorProfile?.status === 'pending';
  const isRejected = user?.authorProfile?.status === 'rejected';
  const submittedDocumentUrl = user?.authorProfile?.documentUrl;
  const submittedDocumentName = user?.authorProfile?.documentName;
  const submitLabel = isPending ? 'Update Application' : (isRejected ? 'Submit Application' : 'Register as Author');

  return (
    <div className="become-author-page">
      <SiteNav isGuest={false} user={user} />
      <main className="become-author-main">
        <div className="become-author-container">
          <div className="become-author-header">
            <h1>Become an Author</h1>
            <p>
              {isPending 
                ? "Your application to become an author is currently pending admin approval. You will have access to the Author Dashboard once approved." 
                : "Share your books with the world. Fill in your author information below to get started. Once registered and approved, you'll have access to the Author Dashboard where you can add and manage your books."}
            </p>
          </div>

          <div className="become-author-card">
            {(isPending || isRejected) && (
              <div className={`status-banner ${isPending ? 'status-pending' : 'status-rejected'}`}>
                
                <p>
                  {isPending
                    ? 'Your author application is should be approved by an admin. You can update your information below if you wish to submit a newer verification document.'
                    : 'Your previous author application was rejected. Please fill the form below again and upload a valid proof document for admin review.'}
                </p>
                {submittedDocumentUrl && (
                  <p>
                    Submitted document: <a href={submittedDocumentUrl} target="_blank" rel="noreferrer">{submittedDocumentName || 'View file'}</a>
                  </p>
                )}
              </div>
            )}
            <form onSubmit={handleSubmit} className="become-author-form">
              {error && <div className="become-author-error">{error}</div>}

              <div className="form-group">
                <label htmlFor="penName">Pen Name / Author Name *</label>
                <input
                  type="text"
                  id="penName"
                  name="penName"
                  value={formData.penName}
                  onChange={handleChange}
                  required
                  placeholder="How you want to be credited on your books"
                  disabled={loading}
                />
                <span className="form-hint">This will appear as the author name on your published books</span>
              </div>

              <div className="form-group">
                <label htmlFor="bio">Author Bio</label>
                <textarea
                  id="bio"
                  name="bio"
                  value={formData.bio}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Tell readers a bit about yourself..."
                  disabled={loading}
                />
              </div>

              <div className="form-group">
                <label htmlFor="website">Website</label>
                <input
                  type="url"
                  id="website"
                  name="website"
                  value={formData.website}
                  onChange={handleChange}
                  placeholder="https://yourwebsite.com"
                  disabled={loading}
                />
              </div>

              <div className="form-section-label">Social Links (optional)</div>
              <div className="form-row-grid">
                <div className="form-group">
                  <label htmlFor="twitter">Twitter / X</label>
                  <input
                    type="url"
                    id="twitter"
                    name="twitter"
                    value={formData.twitter}
                    onChange={handleChange}
                    placeholder="https://twitter.com/username"
                    disabled={loading}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="linkedin">LinkedIn</label>
                  <input
                    type="url"
                    id="linkedin"
                    name="linkedin"
                    value={formData.linkedin}
                    onChange={handleChange}
                    placeholder="https://linkedin.com/in/username"
                    disabled={loading}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="goodreads">Goodreads</label>
                  <input
                    type="url"
                    id="goodreads"
                    name="goodreads"
                    value={formData.goodreads}
                    onChange={handleChange}
                    placeholder="https://goodreads.com/author/show/..."
                    disabled={loading}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="authorDocument">Upload one valid document *</label>
                <input
                  type="file"
                  id="authorDocument"
                  name="authorDocument"
                  accept="application/pdf,image/png,image/jpeg"
                  onChange={handleFileChange}
                  disabled={loading}
                />
                <span className="form-hint">Attach a PDF or image document for author verification.</span>
                {documentFile && (
                  <div className="selected-file">Selected: {documentFile.name}</div>
                )}
              </div>

              <div className="become-author-actions">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => navigate('/homepage')}
                  disabled={loading}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-submit-author"
                  disabled={loading}
                >
                  {loading ? (isPending ? 'Updating...' : 'Submitting...') : submitLabel}
                </button>
              </div>
            </form>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
};

export default BecomeAuthorPage;
