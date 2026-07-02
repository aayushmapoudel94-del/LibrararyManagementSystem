import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './AddQuotePage.css';

const AddQuotePage = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    text: '',
    bookId: '',
    tags: ''
  });
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    const user = localStorage.getItem('user');
    if (!user) {
      navigate('/login');
      return;
    }
    const userData = JSON.parse(user);
    if (userData.role !== 'author') {
      navigate('/community');
      return;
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

    if (!formData.text.trim()) {
      setError('Quote text is required');
      return;
    }

    if (!formData.bookId) {
      setError('Please select a book');
      return;
    }

    if (formData.text.length < 10) {
      setError('Quote must be at least 10 characters long');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/quotes`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            text: formData.text,
            bookId: formData.bookId,
            tags: formData.tags ? formData.tags.split(',').map(t => t.trim()) : []
          })
        }
      );

      if (res.ok) {
        const data = await res.json();
        setSuccess('Quote created successfully!');
        setFormData({
          text: '',
          bookId: '',
          tags: ''
        });
        setTimeout(() => {
          navigate('/community');
        }, 1500);
      } else {
        const errorData = await res.json();
        setError(errorData.message || 'Failed to create quote');
      }
    } catch (err) {
      setError('Error creating quote: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="add-quote-page">
      <div className="quote-form-container">
        <div className="form-header">
          <h1>✨ Add Quote</h1>
          <p>Share an inspiring quote from your favorite book</p>
        </div>

        <form onSubmit={handleSubmit} className="quote-form">
          {error && <div className="alert alert-error">{error}</div>}
          {success && <div className="alert alert-success">{success}</div>}

          <div className="form-group">
            <label htmlFor="text">Quote Text *</label>
            <textarea
              id="text"
              name="text"
              value={formData.text}
              onChange={handleChange}
              placeholder="Enter the quote here..."
              rows="6"
              className="form-input"
            />
            <small>{formData.text.length}/5000</small>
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
            <label htmlFor="tags">Tags (comma-separated)</label>
            <input
              id="tags"
              type="text"
              name="tags"
              value={formData.tags}
              onChange={handleChange}
              placeholder="e.g., inspiration, life, motivation"
              className="form-input"
            />
            <small>Add tags to make your quote more discoverable</small>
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
              {loading ? 'Creating...' : 'Create Quote'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AddQuotePage;
