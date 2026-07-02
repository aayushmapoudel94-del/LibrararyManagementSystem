import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import './ChatPage.css';

const ChatPage = () => {
  const { userId: conversationUserId } = useParams();
  const navigate = useNavigate();
  const [conversations, setConversations] = useState([]);
  const [selectedConversation, setSelectedConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      navigate('/login');
      return;
    }
    setUser(JSON.parse(userData));
    fetchConversations();
  }, [navigate]);

  useEffect(() => {
    if (conversationUserId) {
      setSelectedConversation(conversationUserId);
      fetchConversationMessages(conversationUserId);
    }
  }, [conversationUserId]);

  const fetchConversations = async () => {
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/messages/inbox`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        setConversations(data.data || []);
        if (data.data.length > 0 && !conversationUserId) {
          setSelectedConversation(data.data[0].userId);
          fetchConversationMessages(data.data[0].userId);
        }
      }
    } catch (error) {
      console.error('Error fetching conversations:', error);
    }
  };

  const fetchConversationMessages = async (userId) => {
    try {
      setLoading(true);
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/messages/conversation/${userId}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          }
        }
      );
      if (res.ok) {
        const data = await res.json();
        setMessages(data.data || []);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !selectedConversation) {
      return;
    }

    const messageText = newMessage;
    setNewMessage('');

    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:3001'}/api/messages/send`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${localStorage.getItem('token')}`
          },
          body: JSON.stringify({
            receiverId: selectedConversation,
            text: messageText
          })
        }
      );

      if (res.ok) {
        fetchConversationMessages(selectedConversation);
        fetchConversations();
      }
    } catch (error) {
      console.error('Error sending message:', error);
    }
  };

  const getConversationUser = (convUserId) => {
    const conv = conversations.find(c => c.userId === convUserId);
    return conv?.user;
  };

  const currentUser = getConversationUser(selectedConversation);

  return (
    <div className="chat-page-wrapper">
      <SiteNav isGuest={false} user={user} />
      <div className="chat-page">
      <div className="chat-container">
        {/* Conversations List */}
        <div className="conversations-sidebar">
          <div className="sidebar-header">
            <h2>Messages</h2>
          </div>

          <div className="conversations-list">
            {conversations.length === 0 ? (
              <div className="empty-conversations">
                <p>No conversations yet</p>
              </div>
            ) : (
              conversations.map(conv => (
                <div
                  key={conv.userId}
                  className={`conversation-item ${selectedConversation === conv.userId ? 'active' : ''}`}
                  onClick={() => {
                    setSelectedConversation(conv.userId);
                    fetchConversationMessages(conv.userId);
                  }}
                >
                  {conv.user?.profileImage && (
                    <img src={conv.user.profileImage} alt={conv.user.name} />
                  )}
                  <div className="conv-info">
                    <p className="conv-name">{conv.user?.name}</p>
                    <p className="conv-last-message">{conv.lastMessage}</p>
                  </div>
                  {conv.unreadCount > 0 && (
                    <span className="unread-badge">{conv.unreadCount}</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="chat-main">
          {selectedConversation && currentUser ? (
            <>
              <div className="chat-header">
                <div className="chat-user-info">
                  {currentUser?.profileImage && (
                    <img src={currentUser.profileImage} alt={currentUser.name} />
                  )}
                  <h3>{currentUser?.name}</h3>
                </div>
              </div>

              <div className="messages-container">
                {loading ? (
                  <div className="loading">Loading messages...</div>
                ) : messages.length === 0 ? (
                  <div className="empty-messages">
                    <p>No messages yet. Start the conversation!</p>
                  </div>
                ) : (
                  messages.map(msg => (
                    <div
                      key={msg._id}
                      className={`message ${msg.sender._id === user?._id ? 'sent' : 'received'}`}
                    >
                      <div className="message-content">
                        <p>{msg.text}</p>
                        <span className="message-time">
                          {new Date(msg.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendMessage} className="message-form">
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="message-input"
                />
                <button type="submit" className="btn-send">Send</button>
              </form>
            </>
          ) : (
            <div className="no-conversation">
              <p>Select a conversation to start chatting</p>
            </div>
          )}
        </div>
      </div>
      </div>
      <SiteFooter />
    </div>
  );
};

export default ChatPage;
