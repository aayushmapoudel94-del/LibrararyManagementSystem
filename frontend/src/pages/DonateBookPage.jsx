import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import { showToast } from '../components/Toast.jsx';
import './DonateBookPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const DonateBookPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    isbn: '',
    description: '',
    publisher: '',
    publishedYear: '',
    language: 'English',
    category: 'Fiction',
    genre: 'General',
    coverImageUrl: '',
    notes: ''
  });
  const [myDonations, setMyDonations] = useState([]);
  const [loadingDonations, setLoadingDonations] = useState(false);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userData || !token) {
      navigate('/login');
      return;
    }
    try {
      const parsedUser = JSON.parse(userData);
      
      // Admins cannot access donation page
      if (parsedUser.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      
      setUser(parsedUser);
    } catch {
      navigate('/login');
    }
  }, [navigate]);

  const fetchMyDonations = async () => {
    const token = localStorage.getItem('token');
    if (!token) return;
    setLoadingDonations(true);
    try {
      const res = await fetch(`${API_URL}/donate/my-donations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success && Array.isArray(data.data)) setMyDonations(data.data);
    } catch (err) {
      console.error('Failed to fetch donations', err);
    } finally {
      setLoadingDonations(false);
    }
  };

  useEffect(() => {
    if (user) fetchMyDonations();
  }, [user]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.author || !formData.category) {
      setMessage({ type: 'error', text: 'Please fill in title, author, and category' });
      return;
    }

    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/donate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      const data = await res.json();

      if (data.success) {
        const msg = data.message || 'Thank you for your donation!';
        setMessage({ type: 'success', text: msg });
        showToast(msg, 'success');
        setFormData({ title: '', author: '', isbn: '', description: '', publisher: '', publishedYear: '', language: 'English', category: 'Fiction', genre: 'General', coverImageUrl: '', notes: '' });
        fetchMyDonations();
      } else {
        setMessage({ type: 'error', text: data.message || 'Donation failed' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to submit donation. Make sure the backend is running.' });
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (!user) return <div className="donate-page-loading">Loading...</div>;

  return (
    <div className="donate-page">
      <SiteNav isGuest={false} user={user} />
      <main className="donate-main">
        <section className="donate-hero">
          <h1>Donate a Book</h1>
          <p className="donate-hero-text">
            If you want to donate a book to the library as a user, fill in the details below. Your donation will be reviewed by admin and then added to the library for others to borrow. Thank you for supporting the community.
          </p>
        </section>

        {message.text && (
          <div className={`donate-message donate-message-${message.type}`}>
            {message.text}
          </div>
        )}

        <section className="donate-form-section">
          <h2>Book details</h2>
          <form onSubmit={handleSubmit} className="donate-form">
            <div className="donate-form-row">
              <label className="donate-label">
                Title *
                <input name="title" value={formData.title} onChange={handleChange} required className="donate-input" placeholder="e.g. The Great Gatsby" />
              </label>
              <label className="donate-label">
                Author *
                <input name="author" value={formData.author} onChange={handleChange} required className="donate-input" placeholder="e.g. F. Scott Fitzgerald" />
              </label>
            </div>
            <label className="donate-label">
              ISBN
              <input name="isbn" value={formData.isbn} onChange={handleChange} className="donate-input" placeholder="e.g. 978-0-7432-7356-5" />
            </label>
            <label className="donate-label">
              Category *
              <select name="category" value={formData.category} onChange={handleChange} required className="donate-input">
                <option value="Fiction">Fiction</option>
                <option value="Non-Fiction">Non-Fiction</option>
                <option value="Academic">Academic</option>
                <option value="Reference">Reference</option>
                <option value="Magazine">Magazine</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <div className="donate-form-row">
              <label className="donate-label">
                Publisher
                <input name="publisher" value={formData.publisher} onChange={handleChange} className="donate-input" placeholder="Publisher name" />
              </label>
              <label className="donate-label">
                Year
                <input name="publishedYear" type="number" min="1000" max={new Date().getFullYear() + 1} value={formData.publishedYear || ''} onChange={handleChange} className="donate-input" placeholder="e.g. 2020" />
              </label>
            </div>
            <label className="donate-label">
              Description
              <textarea name="description" value={formData.description} onChange={handleChange} rows={3} className="donate-input donate-textarea" placeholder="Brief description of the book" />
            </label>
            <label className="donate-label">
              Cover image URL
              <input name="coverImageUrl" value={formData.coverImageUrl} onChange={handleChange} className="donate-input" placeholder="https://..." />
            </label>
            <label className="donate-label">
              Notes for admin
              <input name="notes" value={formData.notes} onChange={handleChange} className="donate-input" placeholder="Condition, pickup preference, etc." />
            </label>
            <div className="donate-form-actions">
              <button type="submit" disabled={loading} className="donate-btn-submit">
                {loading ? 'Submitting...' : 'Donate Book'}
              </button>
              <Link to="/homepage" className="donate-btn-cancel">Cancel</Link>
            </div>
          </form>
        </section>

        <section className="donate-my-section">
          <h2>My donations</h2>
          <p className="donate-my-intro">Here are the books you have donated and their status.</p>
          {loadingDonations ? (
            <p className="donate-loading-text">Loading your donations...</p>
          ) : myDonations.length === 0 ? (
            <p className="donate-empty">You haven&apos;t donated any books yet. Use the form above to donate one.</p>
          ) : (
            <ul className="donate-list">
              {myDonations.map((d) => (
                <li key={d._id} className="donate-list-item">
                  <span className="donate-list-title">{d.book?.title || 'Unknown'}</span>
                  <span className="donate-list-author">{d.book?.author}</span>
                  <span className={`donate-list-status donate-list-status-${d.status}`}>
                    {d.status === 'pending' && ' Pending review'}
                    {d.status === 'approved' && '✓ Approved'}
                    {d.status === 'rejected' && 'Rejected'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
};

export default DonateBookPage;
