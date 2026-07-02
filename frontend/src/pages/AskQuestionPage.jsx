import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import './AskQuestionPage.css';

const AskQuestionPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    bookId: '',
    tags: ''
  });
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
    fetchBooks();
  }, [navigate]);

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

    if (!formData.bookId) {
      setError('Please select a book');
      return;
    }

    if (formData.title.length < 10) {
      setError('Title must be at least 10 characters long');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/questions`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            title: formData.title,
            description: formData.description,
            bookId: formData.bookId,
            tags: formData.tags ? formData.tags.split(',').map(t => t.trim()) : []
          })
        }
      );

      if (res.ok) {
        const data = await res.json();
        setSuccess('Question created successfully!');
        setFormData({
          title: '',
          description: '',
          bookId: '',
          tags: ''
        });
        setTimeout(() => {
          navigate(`/question/${data.data._id}`);
        }, 1500);
      } else {
        const errorData = await res.json();
        setError(errorData.message || 'Failed to create question');
      }
    } catch (err) {
      setError('Error creating question: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ask-question-page">
      <SiteNav isGuest={false} user={user} />
      <div className="question-form-container">
        <div className="form-header">
          <h1>❓ Ask a Question</h1>
          <p>Get help from the community about your favorite book</p>
        </div>

        <form onSubmit={handleSubmit} className="question-form">
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <div className="form-group">
            <label htmlFor="title">Question Title *</label>
            <input
              id="title"
              type="text"
              name="title"
              value={formData.title}
              onChange={handleChange}
              placeholder="Ask a specific question about the book..."
              className="form-input"
            />
            <small>{formData.title.length}/500</small>
          </div>

          <div className="form-group">
            <label htmlFor="bookId">Select Book *</label>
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
          </div>

          <div className="form-group">
            <label htmlFor="description">Description (Optional)</label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleChange}
              placeholder="Provide more details about your question..."
              rows="5"
              className="form-input"
            />
            <small>{formData.description.length}/5000</small>
          </div>

          <div className="form-group">
            <label htmlFor="tags">Tags (comma-separated)</label>
            <input
              id="tags"
              type="text"
              name="tags"
              value={formData.tags}
              onChange={handleChange}
              placeholder="e.g., character-analysis, plot, ending"
              className="form-input"
            />
            <small>Add tags to help others find your question</small>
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
              disabled={loading}
              className="btn-submit"
            >
              {loading ? 'Creating...' : 'Ask Question'}
            </button>
          </div>
        </form>
      </div>
      <SiteFooter />
    </div>
  );
};

export default AskQuestionPage;
