import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import './AskAuthorPage.css';

const AskAuthorPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    message: '',
    targetAuthorId: '',
    bookId: ''
  });
  const [authors, setAuthors] = useState([]);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      navigate('/login');
      return;
    }
    try {
      setUser(JSON.parse(userData));
    } catch (err) {
      console.error('Error parsing user data:', err);
    }
    fetchAuthors();
    fetchBooks();
  }, [navigate]);

  const fetchAuthors = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/author-questions/authors-list`
      );
      if (res.ok) {
        const data = await res.json();
        setAuthors(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching authors:', err);
    }
  };

  const fetchBooks = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/books?limit=100`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        setBooks(data.data || []);
      }
    } catch (err) {
      console.error('Error fetching books:', err);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!formData.title.trim()) {
      setError('Question title is required');
      return;
    }

    if (!formData.targetAuthorId) {
      setError('Please select an author');
      return;
    }

    if (!formData.message.trim()) {
      setError('Question message is required');
      return;
    }

    if (formData.title.length < 10) {
      setError('Title must be at least 10 characters long');
      return;
    }

    if (formData.message.length < 20) {
      setError('Message must be at least 20 characters long');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/author-questions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            title: formData.title,
            message: formData.message,
            targetAuthorId: formData.targetAuthorId,
            bookId: formData.bookId || undefined
          })
        }
      );

      if (res.ok) {
        const data = await res.json();
        setSuccess('Question sent to author successfully!');
        setFormData({
          title: '',
          message: '',
          targetAuthorId: '',
          bookId: ''
        });
        setTimeout(() => {
          navigate('/community');
        }, 1500);
      } else {
        const errorData = await res.json();
        setError(errorData.message || 'Failed to send question');
      }
    } catch (err) {
      setError('Error sending question: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ask-author-page">
      <SiteNav isGuest={false} user={user} />
      <div className="ask-author-container">
        <div className="form-header">
          <h1> Ask the Author</h1>
          <p>Connect directly with your favorite authors and get personalized responses</p>
        </div>

        <form onSubmit={handleSubmit} className="author-form">
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <div className="form-group">
            <label htmlFor="targetAuthorId">Select Author *</label>
            <select
              id="targetAuthorId"
              name="targetAuthorId"
              value={formData.targetAuthorId}
              onChange={handleChange}
              className="form-input"
              required
            >
              <option value="">Choose an author...</option>
              {authors.map(author => (
                <option key={author._id} value={author._id}>
                  {author.name}
                </option>
              ))}
            </select>
            {authors.length === 0 && (
              <small className="text-muted">No authors available at this time</small>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="title">Question Title *</label>
            <input
              id="title"
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Ask something specific about the author or their work..."
              className="form-input"
              minLength="10"
              maxLength="500"
              required
            />
            <small>{formData.title.length}/500</small>
          </div>

          <div className="form-group">
            <label htmlFor="bookId">Related Book (Optional)</label>
            <select
              id="bookId"
              name="bookId"
              value={formData.bookId}
              onChange={handleChange}
              className="form-input"
            >
              <option value="">Choose a book...</option>
              {books.map(book => (
                <option key={book._id} value={book._id}>
                  {book.title} by {book.author}
                </option>
              ))}
            </select>
            <small>Optional: Link your question to a specific book</small>
          </div>

          <div className="form-group">
            <label htmlFor="message">Your Question *</label>
            <textarea
              id="message"
              name="message"
              value={formData.message}
              onChange={handleChange}
              placeholder="Write your question in detail... Be clear and thoughtful!"
              rows="6"
              className="form-input"
              minLength="20"
              maxLength="5000"
              required
            />
            <small>{formData.message.length}/5000</small>
          </div>

          <div className="form-actions">
            <button
              type="button"
              onClick={() => navigate('/community')}
              className="btn-cancel"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || authors.length === 0}
              className="btn-submit"
            >
              {loading ? 'Sending...' : 'Send Question'}
            </button>
          </div>
        </form>

        <div className="tips-section">
          <div className="tips-card">
            <h3>💡 Tips for Better Questions</h3>
            <ul>
              <li>Be specific and clear about what you want to know</li>
              <li>Show respect and genuine interest in the author's work</li>
              <li>Avoid spoilers if asking about an ongoing series</li>
              <li>Keep your question constructive and thoughtful</li>
              <li>Authors may take time to respond, please be patient</li>
            </ul>
          </div>
        </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default AskAuthorPage;
