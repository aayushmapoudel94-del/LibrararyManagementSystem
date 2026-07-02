import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import './CommunityPage.css';

const CommunityPage = () => {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState([]);
  const [activeTab, setActiveTab] = useState('questions');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (userData) {
      setUser(JSON.parse(userData));
    }
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      // Fetch questions
      const questionsRes = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/questions?limit=10`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      if (questionsRes.ok) {
        const questionsData = await questionsRes.json();
        setQuestions(questionsData.data || []);
      }
    } catch (error) {
      console.error('Error fetching community data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = () => {
    if (!user) {
      navigate('/login');
      return;
    }
    navigate('/ask-question');
  };

  const handleContactAuthor = (authorId) => {
    if (!user) {
      navigate('/login');
      return;
    }
    navigate(`/chat/${authorId}`);
  };

  return (
    <div className="community-page">
      <SiteNav isGuest={!user} user={user} />
      <div className="community-hero">
        <div className="hero-content">
          <h1>Community Hub</h1>
          <p>Ask questions, get answers, and connect with fellow book lovers</p>
        </div>
      </div>

      <div className="community-container">
        <div className="community-tabs">
          <button 
            className={`tab ${activeTab === 'questions' ? 'active' : ''}`}
            onClick={() => setActiveTab('questions')}
          >
            <span className="tab-icon">❓</span> Q&A
          </button>
          <button 
            className={`tab ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <span className="tab-icon">💬</span> Messages
          </button>
        </div>

        <div className="community-actions">
          {activeTab === 'questions' && (
            <button className="btn-action" onClick={handleAskQuestion}>
              ❓ Ask Question
            </button>
          )}
          {activeTab === 'chat' && user && (
            <button className="btn-action" onClick={() => navigate('/messages')}>
              📧 Go to Messages
            </button>
          )}
        </div>

        {loading ? (
          <div className="loading">Loading community content...</div>
        ) : (
          <>
            {activeTab === 'questions' && (
              <div className="questions-section">
                {questions.length === 0 ? (
                  <div className="empty-state">
                    <p>No questions yet. Be the first to ask one!</p>
                  </div>
                ) : (
                  <div className="questions-list">
                    {questions.map(question => (
                      <div key={question._id} className="question-card">
                        <div className="question-header">
                          <h3 className="question-title">{question.title}</h3>
                          <span className="question-status">
                            {question.isResolved ? '✓ Resolved' : 'Open'}
                          </span>
                        </div>
                        <p className="question-description">{question.description}</p>
                        <div className="question-meta">
                          <span className="book-tag">{question.book?.title}</span>
                          <span className="answer-count">
                            {question.answers?.length || 0} Answers
                          </span>
                          <span className="view-count">
                            {question.views} Views
                          </span>
                        </div>
                        <div className="question-actions">
                          <button 
                            className="btn-view-question"
                            onClick={() => navigate(`/question/${question._id}`)}
                          >
                            View Details →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'chat' && (
              <div className="chat-section">
                <div className="chat-placeholder">
                  <p>💬 Messages coming soon!</p>
                  <p>Connect with other book lovers and authors</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
      <SiteFooter />
    </div>
  );
};

export default CommunityPage;
