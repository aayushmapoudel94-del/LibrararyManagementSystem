import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import './QuestionDetailPage.css';

const QuestionDetailPage = () => {
  const { questionId } = useParams();
  const navigate = useNavigate();
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [answerText, setAnswerText] = useState('');
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    fetchQuestion();
  }, [questionId]);

  const fetchQuestion = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/questions/${questionId}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        setQuestion(data.data);
      }
    } catch (err) {
      setError('Failed to load question');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddAnswer = async (e) => {
    e.preventDefault();
    if (!answerText.trim()) {
      setError('Answer cannot be empty');
      return;
    }

    if (!user) {
      navigate('/login');
      return;
    }

    setSubmittingAnswer(true);
    setError('');

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/questions/${questionId}/answers`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({ text: answerText })
        }
      );

      if (res.ok) {
        const data = await res.json();
        setQuestion(data.data);
        setAnswerText('');
      } else {
        setError('Failed to add answer');
      }
    } catch (err) {
      setError('Error adding answer: ' + err.message);
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const handleMarkResolved = async (answerId) => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/questions/${questionId}/resolve`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({ answerId })
        }
      );

      if (res.ok) {
        const data = await res.json();
        setQuestion(data.data);
      }
    } catch (err) {
      console.error('Error resolving question:', err);
    }
  };

  if (loading) {
    return <div className="loading-page">Loading question...</div>;
  }

  if (!question) {
    return (
      <div className="error-page">
        <p>Question not found</p>
        <button onClick={() => navigate('/community')} className="btn-back">
          Back to Community
        </button>
      </div>
    );
  }

  return (
    <div className="question-detail-page">
      <div className="detail-container">
        <button onClick={() => navigate('/community')} className="btn-back-link">
          ← Back to Community
        </button>

        <div className="question-detail-card">
          <div className="detail-header">
            <h1>{question.title}</h1>
            <span className={`status-badge ${question.isResolved ? 'resolved' : 'open'}`}>
              {question.isResolved ? '✓ Resolved' : 'Open'}
            </span>
          </div>

          {question.description && (
            <p className="detail-description">{question.description}</p>
          )}

          <div className="detail-meta">
            <span className="book-meta">📚 {question.book?.title}</span>
            <span className="views-meta">👁️ {question.views} Views</span>
            <span className="asker-meta">
              👤 Asked by {question.asker?.name}
            </span>
          </div>

          {question.tags && question.tags.length > 0 && (
            <div className="tags">
              {question.tags.map(tag => (
                <span key={tag} className="tag">{tag}</span>
              ))}
            </div>
          )}
        </div>

        <div className="answers-section">
          <h2>Answers ({question.answers?.length || 0})</h2>

          {error && <div className="alert alert-error">{error}</div>}

          {question.answers && question.answers.length > 0 ? (
            <div className="answers-list">
              {question.answers.map(answer => (
                <div key={answer._id} className="answer-card">
                  <div className="answer-header">
                    <div className="answerer-info">
                      {answer.author?.profileImage && (
                        <img src={answer.author.profileImage} alt={answer.author.name} />
                      )}
                      <div>
                        <p className="answerer-name">{answer.author?.name}</p>
                        <p className="answer-date">{new Date(answer.createdAt).toLocaleDateString()}</p>
                      </div>
                    </div>
                    {answer.isAccepted && (
                      <span className="accepted-badge">✓ Accepted Answer</span>
                    )}
                  </div>
                  <p className="answer-text">{answer.text}</p>
                  <div className="answer-actions">
                    <button className="btn-like">♥ {answer.likes?.length || 0}</button>
                    {user && question.asker._id === user._id && !question.isResolved && (
                      <button
                        className="btn-accept"
                        onClick={() => handleMarkResolved(answer._id)}
                      >
                        ✓ Mark as Solution
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty-answers">
              <p>No answers yet. Be the first to help!</p>
            </div>
          )}

          {!question.isResolved && (
            <>
              <h3>Add Your Answer</h3>
              <form onSubmit={handleAddAnswer} className="answer-form">
                <textarea
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder="Share your answer..."
                  rows="5"
                  className="answer-textarea"
                />
                <button
                  type="submit"
                  disabled={submittingAnswer}
                  className="btn-submit-answer"
                >
                  {submittingAnswer ? 'Submitting...' : 'Submit Answer'}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default QuestionDetailPage;
