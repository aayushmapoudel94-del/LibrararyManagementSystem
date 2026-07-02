import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { showToast } from '../components/Toast.jsx';
import './AuthorPage.css';

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3001') + '/api';

const AddBookPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const [ebookFile, setEbookFile] = useState(null);
  const [formData, setFormData] = useState({
    title: '',
    author: '',
    isbn: '',
    description: '',
    publisher: '',
    publishedYear: '',
    language: 'English',
    category: 'Fiction',
    genre: '',
    bookType: 'physical',
    totalCopies: 1,
    shelfLocation: '',
    coverImageUrl: '',
    ebookContentUrl: '',
    ebookFileType: 'pdf',
    price: 0,
    isForSale: false,
    isThrift: false,
    thriftPrice: 0,
    canBorrowThrift: true,
    authorPaymentPerBook: 0
  });

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'admin' && parsedUser.role !== 'author') {
        navigate('/homepage');
        return;
      }
      setUser(parsedUser);
      // Auto-fill author name from author profile for authors
      if (parsedUser.role === 'author' && parsedUser.authorProfile?.penName) {
        setFormData(prev => ({ ...prev, author: parsedUser.authorProfile.penName }));
      }
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/login');
    }
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage({ type: '', text: '' });

    try {
      const token = localStorage.getItem('token');

      if (!token) {
        setMessage({ type: 'error', text: 'Please login first' });
        navigate('/login');
        return;
      }

      let ebookContentUrl = formData.ebookContentUrl;
      let ebookContentPublicId = null;

      // If e-book type and user selected a PDF file, upload it first (to Cloudinary or local)
      if ((formData.bookType === 'ebook' || formData.bookType === 'both') && ebookFile) {
        const formDataUpload = new FormData();
        formDataUpload.append('ebookFile', ebookFile);
        const uploadRes = await fetch(`${API_URL}/books/upload-ebook`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: formDataUpload
        });
        const uploadData = await uploadRes.json();
        if (!uploadData.success) {
          setMessage({ type: 'error', text: uploadData.message || 'Failed to upload e-book PDF' });
          setLoading(false);
          return;
        }
        ebookContentUrl = uploadData.url;
        if (uploadData.publicId) ebookContentPublicId = uploadData.publicId;
      }

      const payload = { ...formData, ebookContentUrl, ebookContentPublicId: ebookContentPublicId || undefined };

      const response = await fetch(`${API_URL}/books`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (data.success) {
        const msg = user.role === 'admin' ? 'Book added successfully!' : 'Book added successfully! It will be reviewed by admin.';
        setMessage({ type: 'success', text: msg });
        showToast(msg, 'success');
        setFormData({
          title: '',
          author: '',
          isbn: '',
          description: '',
          publisher: '',
          publishedYear: '',
          language: 'English',
          category: 'Fiction',
          genre: '',
          bookType: 'physical',
          totalCopies: 1,
          shelfLocation: '',
          coverImageUrl: '',
          ebookContentUrl: '',
          ebookFileType: 'pdf',
          price: 0,
          isForSale: false,
          isThrift: false,
          thriftPrice: 0,
          canBorrowThrift: true,
          authorPaymentPerBook: 0
        });
        setEbookFile(null);

        setTimeout(() => {
          if (user.role === 'admin') {
            navigate('/admin/dashboard');
          } else {
            navigate('/author/dashboard');
          }
        }, 2000);
      } else {
        setMessage({ type: 'error', text: data.message });
      }
    } catch (error) {
      console.error('Error:', error);
      setMessage({ type: 'error', text: 'Failed to add book. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="loading-screen">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="admin-add-book-page">
      <div className="admin-container">
        <div className="page-header">
          <div>
            <h1>Add New Book</h1>
            {user?.role === 'author' && <p className="page-header-hint">Set how much you keep per book sale below—easy and quick.</p>}
          </div>
          <button onClick={() => navigate(user.role === 'admin' ? '/admin/dashboard' : '/author/dashboard')} className="btn-back">
            ← Back
          </button>
        </div>

        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}

        <div className="add-book-card">
          <div className="book-form">
            <div className="form-section">
              <h2>Basic Information</h2>
              <div className="form-grid">
                <div className="form-group">
                  <label>Book Title *</label>
                  <input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    required
                    placeholder="Enter book title"
                  />
                </div>

                <div className="form-group">
                  <label>Author *</label>
                  <input
                    type="text"
                    name="author"
                    value={formData.author}
                    onChange={handleChange}
                    required
                    placeholder="Author name"
                  />
                </div>

                <div className="form-group">
                  <label>ISBN</label>
                  <input
                    type="text"
                    name="isbn"
                    value={formData.isbn}
                    onChange={handleChange}
                    placeholder="ISBN (optional)"
                  />
                </div>

                <div className="form-group">
                  <label>Publisher</label>
                  <input
                    type="text"
                    name="publisher"
                    value={formData.publisher}
                    onChange={handleChange}
                    placeholder="Publisher name"
                  />
                </div>

                <div className="form-group">
                  <label>Published Year</label>
                  <input
                    type="number"
                    name="publishedYear"
                    value={formData.publishedYear}
                    onChange={handleChange}
                    min="1000"
                    max={new Date().getFullYear() + 1}
                    placeholder="2024"
                  />
                </div>

                <div className="form-group">
                  <label>Language</label>
                  <select
                    name="language"
                    value={formData.language}
                    onChange={handleChange}
                  >
                    <option value="English">English</option>
                    <option value="Nepali">Nepali</option>
                    <option value="Hindi">Hindi</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="form-section">
              <h2>Description</h2>
              <div className="form-group">
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="4"
                  placeholder="Brief description of the book..."
                />
              </div>
            </div>

            <div className="form-section">
              <h2>Book Type</h2>
              <div className="form-grid">
                <div className="form-group">
                  <label>Book Type *</label>
                  <select
                    name="bookType"
                    value={formData.bookType}
                    onChange={handleChange}
                    required
                  >
                    <option value="physical">Physical Book</option>
                    <option value="ebook">E-Book</option>
                    <option value="both">Both (Physical + E-Book)</option>
                  </select>
                  <p className="form-hint form-hint-block">Choose &quot;Both&quot; to offer physical + e-book (PDF). After payment, users get e-book access to read the PDF.</p>
                </div>

                <div className="form-group">
                  <label>Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    required
                  >
                    <option value="Fiction">Fiction</option>
                    <option value="Non-Fiction">Non-Fiction</option>
                    <option value="Academic">Academic</option>
                    <option value="Reference">Reference</option>
                    <option value="Magazine">Magazine</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className="form-group">
                  <label>Genre</label>
                  <input
                    type="text"
                    name="genre"
                    value={formData.genre}
                    onChange={handleChange}
                    placeholder="e.g., Mystery, Romance, Sci-Fi, etc."
                  />
                </div>

                {formData.bookType !== 'ebook' && (
                  <>
                    <div className="form-group">
                      <label>Total Copies</label>
                      <input
                        type="number"
                        name="totalCopies"
                        value={formData.totalCopies}
                        onChange={handleChange}
                        min="1"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label>Shelf Location</label>
                      <input
                        type="text"
                        name="shelfLocation"
                        value={formData.shelfLocation}
                        onChange={handleChange}
                        placeholder="e.g., A3-12"
                      />
                    </div>
                  </>
                )}

                <div className="form-group">
                  <label>Cover Image URL</label>
                  <input
                    type="url"
                    name="coverImageUrl"
                    value={formData.coverImageUrl}
                    onChange={handleChange}
                    placeholder="https://example.com/image.jpg"
                  />
                </div>

                {(formData.bookType === 'ebook' || formData.bookType === 'both') && (
                  <>
                    <div className="form-group">
                      <label>E-Book PDF (upload – same as physical book)</label>
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          setEbookFile(file || null);
                          if (file) setFormData((prev) => ({ ...prev, ebookContentUrl: '' }));
                        }}
                      />
                      {ebookFile && (
                        <span className="form-hint">Selected: {ebookFile.name}. Upload happens when you click Add Book.</span>
                      )}
                    </div>
                    <div className="form-group">
                      <label>Or E-Book Content URL (if not uploading a file)</label>
                      <input
                        type="url"
                        name="ebookContentUrl"
                        value={formData.ebookContentUrl}
                        onChange={(e) => {
                          handleChange(e);
                          if (e.target.value) setEbookFile(null);
                        }}
                        placeholder="https://example.com/book.pdf"
                        disabled={!!ebookFile}
                      />
                      <span className="form-hint">Upload a PDF of the full book (all pages), same as the physical copy. After purchase or borrow, readers get access to read here.</span>
                    </div>

                    <div className="form-group">
                      <label>E-Book File Type</label>
                      <select
                        name="ebookFileType"
                        value={formData.ebookFileType}
                        onChange={handleChange}
                      >
                        <option value="pdf">PDF</option>
                        <option value="epub">EPUB</option>
                        <option value="txt">TXT</option>
                        <option value="docx">DOCX</option>
                      </select>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="form-section form-section-pricing">
              <h2>Pricing &amp; Payment Rate</h2>
              <div className="form-grid">``
                <div className="form-group form-group-highlight">
                  <label>Amount you keep per sale (Rs) *</label>
                  <input
                    type="number"
                    name="authorPaymentPerBook"
                    value={formData.authorPaymentPerBook}
                    onChange={handleChange}
                    min="0"
                    step="1"
                    placeholder="0"
                  />
                  <span className="form-hint">Fixed rupees amount you earn per book sale. Example: 50, 100, 200, etc.</span>
                </div>

                <div className="form-group">
                  <label>
                    <input
                      type="checkbox"
                      name="isForSale"
                      checked={formData.isForSale}
                      onChange={(e) => setFormData({...formData, isForSale: e.target.checked})}
                    />
                    {' '}Book is for Sale
                  </label>
                </div>

                {formData.isForSale && (
                  <div className="form-group">
                    <label>Price (NPR)</label>
                    <input
                      type="number"
                      name="price"
                      value={formData.price}
                      onChange={handleChange}
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                    />
                  </div>
                )}

                {user?.role === 'admin' && (
                  <div className="form-group">
                    <label>
                      <input
                        type="checkbox"
                        name="isThrift"
                        checked={formData.isThrift}
                        onChange={(e) => setFormData({
                          ...formData,
                          isThrift: e.target.checked,
                          thriftPrice: e.target.checked ? 50 : 0
                        })}
                      />
                      {' '}Available for Thrift
                    </label>
                  </div>
                )}

                {user?.role === 'admin' && formData.isThrift && (
                  <>
                    <div className="form-group">
                      <label>Thrift Price (NPR)</label>
                      <input
                        type="number"
                        name="thriftPrice"
                        value={formData.thriftPrice}
                        onChange={handleChange}
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        disabled
                      />
                      <span className="form-hint">Fixed thrift price is 50 for all thrift books.</span>
                    </div>

                    <div className="form-group">
                      <label>
                        <input
                          type="checkbox"
                          name="canBorrowThrift"
                          checked={formData.canBorrowThrift}
                          onChange={(e) => setFormData({...formData, canBorrowThrift: e.target.checked})}
                        />
                        {' '}Can Borrow Thrift Book
                      </label>
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="form-actions">
              <button
                type="button"
                onClick={() => navigate(user.role === 'admin' ? '/admin/dashboard' : '/author/dashboard')}
                className="btn-cancel"
                disabled={loading}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                className="btn-submit"
                disabled={loading}
              >
                {loading ? 'Adding Book...' : 'Add Book'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AddBookPage;
