import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import './AuthorQuestionsPage.css';

const AuthorQuestionsPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('unanswered');
  const [answerText, setAnswerText] = useState('');
  const [expandedQuestionId, setExpandedQuestionId] = useState(null);
  const [submittingAnswer, setSubmittingAnswer] = useState(null);
  const [pageNum, setPageNum] = useState(1);

  const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3001';

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      navigate('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if ((parsedUser.role || '').toLowerCase() !== 'author') {
        navigate('/homepage');
        return;
      }
      setUser(parsedUser);
    } catch (error) {
      console.error('Error parsing user data:', error);
      navigate('/login');
    }
  }, [navigate]);

  useEffect(() => {
    if (user) {
      fetchQuestions();
    }
  }, [user, pageNum]);

  const fetchQuestions = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_BASE}/api/author-questions/my-questions?page=${pageNum}&limit=10`,
        {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (res.ok) {
        const data = await res.json();
        setQuestions(data.data || []);
      } else if (res.status === 403) {
        navigate('/homepage');
      }
    } catch (error) {
      console.error('Error fetching questions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitAnswer = async (questionId) => {
    if (!answerText.trim()) {
      alert('Please write an answer');
      return;
    }

    setSubmittingAnswer(questionId);

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_BASE}/api/author-questions/${questionId}/answers`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({ text: answerText })
        }
      );

      if (res.ok) {
        setAnswerText('');
        setExpandedQuestionId(null);
        fetchQuestions();
        alert('Answer submitted successfully!');
      } else {
        alert('Failed to submit answer');
      }
    } catch (error) {
      console.error('Error submitting answer:', error);
      alert('Error submitting answer');
    } finally {
      setSubmittingAnswer(null);
    }
  };

  const handleResolveQuestion = async (questionId) => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_BASE}/api/author-questions/${questionId}/resolve`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (res.ok) {
        fetchQuestions();
        alert('Question marked as resolved!');
      }
    } catch (error) {
      console.error('Error resolving question:', error);
    }
  };

  const handleDeleteQuestion = async (questionId) => {
    if (!window.confirm('Are you sure you want to delete this question?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `${API_BASE}/api/author-questions/${questionId}`,
        {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        }
      );

      if (res.ok) {
        fetchQuestions();
        alert('Question deleted!');
      }
    } catch (error) {
      console.error('Error deleting question:', error);
    }
  };

  const filteredQuestions = questions.filter(q => {
    if (activeTab === 'unanswered') {
      return q.answers.length === 0;
    } else if (activeTab === 'answered') {
      return q.answers.length > 0;
    }
    return true;
  });

  const unansweredCount = questions.filter(q => q.answers.length === 0).length;
  const answeredCount = questions.filter(q => q.answers.length > 0).length;

  if (!user) {
    return (
      <div className="loading-screen">
        <div className="spinner-large"></div>
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="author-questions-page">
      <SiteNav isGuest={false} user={user} />

      <div className="author-questions-container">
        <div className="questions-header">
          <h1>📨 Questions from Readers</h1>
          <p>Manage questions asked by your readers and provide personalized responses</p>
        </div>

        <div className="questions-tabs">
          <button
            className={`tab-button ${activeTab === 'unanswered' ? 'active' : ''}`}
            onClick={() => { setActiveTab('unanswered'); setPageNum(1); }}
          >
            Unanswered ({unansweredCount})
          </button>
          <button
            className={`tab-button ${activeTab === 'answered' ? 'active' : ''}`}
            onClick={() => { setActiveTab('answered'); setPageNum(1); }}
          >
            Answered ({answeredCount})
          </button>
          <button
            className={`tab-button ${activeTab === 'all' ? 'active' : ''}`}
            onClick={() => { setActiveTab('all'); setPageNum(1); }}
          >
            All ({questions.length})
          </button>
        </div>

        {loading ? (
          <div className="loading-spinner">
            <p>Loading questions...</p>
          </div>
        ) : filteredQuestions.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>No questions found</p>
            <small>When readers ask you questions, they'll appear here</small>
          </div>
        ) : (
          <div className="questions-list">
            {filteredQuestions.map(question => (
              <div key={question._id} className="question-card">
                <div className="question-header">
                  <div className="question-title-section">
                    <h3>{question.title}</h3>
                    <div className="question-meta">
                      <span className="asker-name">From: {question.asker?.name || 'Anonymous'}</span>
                      <span className="question-date">
                        {new Date(question.createdAt).toLocaleDateString()}
                      </span>
                      {question.isResolved && (
                        <span className="badge badge-resolved">✓ Resolved</span>
                      )}
                      {question.answers.length > 0 && (
                        <span className="badge badge-answered">✓ Answered</span>
                      )}
                    </div>
                  </div>
                  {question.book && (
                    <div className="book-link">
                      <span className="book-title">{question.book?.title}</span>
                    </div>
                  )}
                </div>

                <div className="question-content">
                  <p className="question-message">{question.message}</p>
                </div>

                {question.answers.length > 0 && (
                  <div className="answers-section">
                    <h4>Your Answers ({question.answers.length})</h4>
                    {question.answers.map((answer, idx) => (
                      <div key={idx} className="answer-item">
                        <div className="answer-meta">
                          <strong>You</strong>
                          <span className="answer-date">
                            {new Date(answer.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="answer-text">{answer.text}</p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="question-actions">
                  {expandedQuestionId === question._id ? (
                    <div className="answer-form">
                      <textarea
                        value={answerText}
                        onChange={(e) => setAnswerText(e.target.value)}
                        placeholder="Write your response to this question..."
                        rows="4"
                        className="answer-textarea"
                      />
                      <div className="form-buttons">
                        <button
                          className="btn-cancel"
                          onClick={() => {
                            setExpandedQuestionId(null);
                            setAnswerText('');
                          }}
                        >
                          Cancel
                        </button>
                        <button
                          className="btn-submit-answer"
                          onClick={() => handleSubmitAnswer(question._id)}
                          disabled={submittingAnswer === question._id}
                        >
                          {submittingAnswer === question._id ? 'Submitting...' : 'Submit Answer'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {question.answers.length === 0 && (
                        <button
                          className="btn-reply"
                          onClick={() => setExpandedQuestionId(question._id)}
                        >
                          Reply to Question
                        </button>
                      )}
                      {question.answers.length > 0 && !question.isResolved && (
                        <button
                          className="btn-resolve"
                          onClick={() => handleResolveQuestion(question._id)}
                        >
                          Mark as Resolved
                        </button>
                      )}
                      <button
                        className="btn-delete"
                        onClick={() => handleDeleteQuestion(question._id)}
                      >
                        Delete
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SiteFooter />
    </div>
  );
};

export default AuthorQuestionsPage;
