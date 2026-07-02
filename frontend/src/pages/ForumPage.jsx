import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import SiteNav from '../components/SiteNav';
import SiteFooter from '../components/SiteFooter';
import { getApiBaseUrl, getApiOrigin } from '../utils/apiBase';
import './ForumPage.css';

const FLAIRS = ['All', 'Discussion', 'Recommendation', 'Review', 'Question', 'News', 'Other'];
const SORT_OPTIONS = [
  { key: 'newest', label: '🕐 New' },
  { key: 'popular', label: '🔥 Hot' },
  { key: 'oldest', label: '📅 Old' },
];

const API_BASE = getApiBaseUrl();
const API_ORIGIN = getApiOrigin();

const resolveImageUrl = (src) => {
  if (!src || typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  const path = src.startsWith('/') ? src : `/${src}`;
  return `${API_ORIGIN}${path}`;
};

const timeAgo = (dateStr) => {
  const diff = Date.now() - new Date(dateStr).getTime();
  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`;
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

// SVG icons
const UpArrow = () => (
  <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 19V5M5 12l7-7 7 7"/>
  </svg>
);
const DownArrow = () => (
  <svg viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 5v14M19 12l-7 7-7-7"/>
  </svg>
);
const CommentIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
  </svg>
);
const ViewIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
  </svg>
);
const HeartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
  </svg>
);
const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
  </svg>
);

/* ═══════════════ AVATAR HELPER ═══════════════ */
const Avatar = ({ user, size = 20, className = '' }) => {
  if (!user) return null;
  const initials = (user.name || 'U').split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  if (user.profileImage) {
    return <img src={resolveImageUrl(user.profileImage)} alt="" className={className || 'forum-post-author-avatar'} style={{ width: size, height: size }} />;
  }
  return <span className={className || 'forum-post-author-initials'} style={{ width: size, height: size, fontSize: size * 0.35 }}>{initials}</span>;
};

/* ═══════════════ MAIN FORUM PAGE ═══════════════ */
const ForumPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const token = localStorage.getItem('token');

  // Posts list state
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });
  const [sort, setSort] = useState('newest');
  const [flair, setFlair] = useState('All');
  const [search, setSearch] = useState('');
  const searchTimeout = useRef(null);

  // Detail modal
  const [selectedPost, setSelectedPost] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  // Create modal
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (u) setUser(JSON.parse(u));
  }, []);

  /* ── Fetch posts ── */
  const fetchPosts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 15, sort });
      if (flair !== 'All') params.set('flair', flair);
      if (search.trim()) params.set('search', search.trim());

      const res = await fetch(`${API_BASE}/forum?${params}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data.success) {
        setPosts(data.data);
        setPagination(data.pagination);
      }
    } catch (e) {
      console.error('Fetch forum posts failed:', e);
    } finally {
      setLoading(false);
    }
  }, [page, sort, flair, search, token]);

  useEffect(() => { fetchPosts(); }, [fetchPosts]);

  /* ── Search debounce ── */
  const handleSearchChange = (val) => {
    setSearch(val);
    if (searchTimeout.current) clearTimeout(searchTimeout.current);
    searchTimeout.current = setTimeout(() => {
      setPage(1);
    }, 400);
  };

  /* ── Vote on a post (optimistic UI) ── */
  const handleVote = async (postId, type) => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}/${type}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPosts(prev => prev.map(p =>
          p._id === postId ? {
            ...p,
            likes: data.userLiked
              ? [...(p.likes || []), user?._id || user?.id].filter(Boolean)
              : (p.likes || []).filter(id => String(id) !== String(user?._id || user?.id)),
            dislikes: data.userDisliked
              ? [...(p.dislikes || []), user?._id || user?.id].filter(Boolean)
              : (p.dislikes || []).filter(id => String(id) !== String(user?._id || user?.id)),
          } : p
        ));
        // Also update detail if open
        if (selectedPost && selectedPost._id === postId) {
          setSelectedPost(prev => ({
            ...prev,
            likes: data.userLiked
              ? [...(prev.likes || []), user?._id || user?.id].filter(Boolean)
              : (prev.likes || []).filter(id => String(id) !== String(user?._id || user?.id)),
            dislikes: data.userDisliked
              ? [...(prev.dislikes || []), user?._id || user?.id].filter(Boolean)
              : (prev.dislikes || []).filter(id => String(id) !== String(user?._id || user?.id)),
          }));
        }
      }
    } catch (e) {
      console.error('Vote failed:', e);
    }
  };

  /* ── Like post ── */
  const handleLike = async (postId) => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setPosts(prev => prev.map(p =>
          p._id === postId ? {
            ...p,
            likes: data.userLiked
              ? [...(p.likes || []), user?._id || user?.id].filter(Boolean)
              : (p.likes || []).filter(id => String(id) !== String(user?._id || user?.id))
          } : p
        ));
        // Also update detail if open
        if (selectedPost && selectedPost._id === postId) {
          setSelectedPost(prev => ({
            ...prev,
            likes: data.userLiked
              ? [...(prev.likes || []), user?._id || user?.id].filter(Boolean)
              : (prev.likes || []).filter(id => String(id) !== String(user?._id || user?.id))
          }));
        }
      }
    } catch (e) {
      console.error('Like failed:', e);
    }
  };

  /* ── Open post detail ── */
  const openDetail = async (postId) => {
    setDetailLoading(true);
    setSelectedPost(null);
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {}
      });
      const data = await res.json();
      if (data.success) setSelectedPost(data.data);
    } catch (e) {
      console.error('Fetch post detail failed:', e);
    } finally {
      setDetailLoading(false);
    }
  };

  /* ── Delete post ── */
  const handleDeletePost = async (postId) => {
    if (!window.confirm('Delete this post? This cannot be undone.')) return;
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setSelectedPost(null);
        fetchPosts();
      }
    } catch (e) {
      console.error('Delete post failed:', e);
    }
  };

  /* ── Add comment (from detail) ── */
  const handleAddComment = async (postId, text) => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ text })
      });
      const data = await res.json();
      if (data.success) {
        setSelectedPost(data.data);
        // update comment count in list
        setPosts(prev => prev.map(p => p._id === postId ? { ...p, comments: data.data.comments } : p));
      }
    } catch (e) {
      console.error('Add comment failed:', e);
    }
  };

  /* ── Delete comment ── */
  const handleDeleteComment = async (postId, commentId) => {
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}/comments/${commentId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) openDetail(postId);
    } catch (e) {
      console.error('Delete comment failed:', e);
    }
  };

  /* ── Toggle comment like ── */
  const handleCommentLike = async (postId, commentId) => {
    if (!token) { navigate('/login'); return; }
    try {
      const res = await fetch(`${API_BASE}/forum/${postId}/comments/${commentId}/like`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success && selectedPost) {
        setSelectedPost(prev => ({
          ...prev,
          comments: prev.comments.map(c =>
            c._id === commentId
              ? { ...c, likes: data.userLiked ? [...(c.likes || []), user?._id] : (c.likes || []).filter(id => String(id) !== String(user?._id || user?.id)) }
              : c
          )
        }));
      }
    } catch (e) {
      console.error('Comment like failed:', e);
    }
  };

  /* ── Voting helpers ── */
  const userId = user?._id || user?.id;
  const isLiked = (post) => post.likes?.some(id => String(id?._id || id) === String(userId));
  const isPostLiked = (post) => post.likes?.some(id => String(id?._id || id) === String(userId));
  const isDisliked = (post) => post.dislikes?.some(id => String(id?._id || id) === String(userId));
  const getScore = (post) => (post.likes?.length || 0) - (post.dislikes?.length || 0);
  const isOwnPost = (post) => post.author && String(post.author._id || post.author) === String(userId);

  return (
    <div className="forum-page">
      <SiteNav isGuest={!user} user={user} />

      {/* Hero */}
      <div className="forum-hero">
        <h1> Community Forum</h1>
        <p>Share ideas, recommend books, and connect with fellow readers</p>
      </div>

      <div className="forum-container">
        {/* Toolbar */}
        <div className="forum-toolbar">
          <div className="forum-toolbar-left">
            {SORT_OPTIONS.map(opt => (
              <button
                key={opt.key}
                className={`forum-sort-btn ${sort === opt.key ? 'active' : ''}`}
                onClick={() => { setSort(opt.key); setPage(1); }}
              >
                {opt.label}
              </button>
            ))}
            <select
              className="forum-flair-select"
              value={flair}
              onChange={e => { setFlair(e.target.value); setPage(1); }}
            >
              {FLAIRS.map(f => <option key={f} value={f}>{f === 'All' ? '🏷️ All Flairs' : f}</option>)}
            </select>
            <input
              type="text"
              className="forum-search-input"
              placeholder="Search posts…"
              value={search}
              onChange={e => handleSearchChange(e.target.value)}
            />
          </div>
          <button
            className="forum-create-btn"
            onClick={() => {
              if (!token) { navigate('/login'); return; }
              setShowCreate(true);
            }}
          >
            ✍️ Create Post
          </button>
        </div>

        {/* Posts List */}
        {loading ? (
          <div className="forum-loading">
            <div className="forum-spinner" />
            <p>Loading forum posts…</p>
          </div>
        ) : posts.length === 0 ? (
          <div className="forum-empty">
            <div className="forum-empty-icon">💬</div>
            <p>No posts yet. Be the first to start a discussion!</p>
            <p style={{ fontSize: '0.85rem' }}>Click "Create Post" to share your thoughts</p>
          </div>
        ) : (
          <>
            {posts.map(post => (
              <PostCard
                key={post._id}
                post={post}
                userId={userId}
                isLiked={isLiked(post)}
                isDisliked={isDisliked(post)}
                isPostLiked={isPostLiked(post)}
                score={getScore(post)}
                onVote={handleVote}
                onLike={handleLike}
                onOpen={openDetail}
              />
            ))}

            {/* Pagination */}
            {pagination.pages > 1 && (
              <div className="forum-pagination">
                <button className="forum-page-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
                {Array.from({ length: Math.min(pagination.pages, 7) }, (_, i) => {
                  let num;
                  if (pagination.pages <= 7) {
                    num = i + 1;
                  } else if (page <= 4) {
                    num = i + 1;
                  } else if (page >= pagination.pages - 3) {
                    num = pagination.pages - 6 + i;
                  } else {
                    num = page - 3 + i;
                  }
                  return (
                    <button
                      key={num}
                      className={`forum-page-btn ${page === num ? 'active' : ''}`}
                      onClick={() => setPage(num)}
                    >
                      {num}
                    </button>
                  );
                })}
                <span className="forum-page-info">{pagination.total} posts</span>
                <button className="forum-page-btn" disabled={page >= pagination.pages} onClick={() => setPage(p => p + 1)}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Overlay */}
      {(selectedPost || detailLoading) && (
        <PostDetailModal
          post={selectedPost}
          loading={detailLoading}
          user={user}
          userId={userId}
          token={token}
          isLiked={selectedPost ? isLiked(selectedPost) : false}
          isDisliked={selectedPost ? isDisliked(selectedPost) : false}
          score={selectedPost ? getScore(selectedPost) : 0}
          isOwn={selectedPost ? isOwnPost(selectedPost) : false}
          onClose={() => { setSelectedPost(null); setDetailLoading(false); }}
          onVote={handleVote}
          onAddComment={handleAddComment}
          onDeleteComment={handleDeleteComment}
          onCommentLike={handleCommentLike}
          onDelete={handleDeletePost}
        />
      )}

      {/* Create Post Modal */}
      {showCreate && (
        <CreatePostModal
          token={token}
          onClose={() => setShowCreate(false)}
          onCreated={() => { setShowCreate(false); setPage(1); setSort('newest'); fetchPosts(); }}
        />
      )}

      <SiteFooter />
    </div>
  );
};

/* ═══════════════ POST CARD ═══════════════ */
const PostCard = ({ post, userId, isLiked, isDisliked, isPostLiked, score, onVote, onLike, onOpen }) => {
  const author = post.author || {};
  const recBook = post.recommendedBook;

  return (
    <div className={`forum-post-card ${post.isPinned ? 'pinned' : ''}`}>
      {/* Vote sidebar */}
      <div className="forum-vote-sidebar">
        <button className={`forum-vote-btn ${isLiked ? 'active-up' : ''}`} onClick={() => onVote(post._id, 'like')} title="Upvote">
          <UpArrow />
        </button>
        <span className={`forum-vote-score ${score > 0 ? 'positive' : score < 0 ? 'negative' : ''}`}>
          {score}
        </span>
        <button className={`forum-vote-btn ${isDisliked ? 'active-down' : ''}`} onClick={() => onVote(post._id, 'dislike')} title="Downvote">
          <DownArrow />
        </button>
      </div>

      {/* Body */}
      <div className="forum-post-body">
        <div className="forum-post-meta">
          <span className={`forum-post-flair flair-${post.flair}`}>{post.flair}</span>
          <Avatar user={author} size={20} />
          <span className="forum-post-author-name">{author.name || 'Unknown'}</span>
          {author.role && author.role !== 'user' && (
            <span className={`forum-post-author-role role-${author.role}`}>{author.role}</span>
          )}
          <span>•</span>
          <span>{timeAgo(post.createdAt)}</span>
          {post.isPinned && (
            <span className="forum-post-pinned-badge">📌 Pinned</span>
          )}
        </div>

        <h3 className="forum-post-title" onClick={() => onOpen(post._id)}>
          {post.title}
        </h3>
        <p className="forum-post-excerpt">{post.body}</p>

        {recBook && (
          <div className="forum-post-book-rec">
            <span className="forum-post-book-rec-icon">📖</span>
            <span className="forum-post-book-rec-title">{recBook.title}</span>
            {recBook.author && <span className="forum-post-book-rec-author">by {recBook.author}</span>}
          </div>
        )}

        <div className="forum-post-stats">
          <button className={`forum-post-stat ${isPostLiked ? 'liked' : ''}`} onClick={() => onLike(post._id)} title="Like this post">
            <HeartIcon /> {post.likes?.length || 0} Likes
          </button>
          <button className="forum-post-stat" onClick={() => onOpen(post._id)}>
            <CommentIcon /> {post.comments?.length || 0} Comments
          </button>
          <span className="forum-post-stat">
            <ViewIcon /> {post.views || 0} Views
          </span>
        </div>
      </div>
    </div>
  );
};

/* ═══════════════ POST DETAIL MODAL ═══════════════ */
const PostDetailModal = ({
  post, loading, user, userId, token,
  isLiked, isDisliked, score, isOwn,
  onClose, onVote, onAddComment, onDeleteComment, onCommentLike, onDelete
}) => {
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmitComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || submitting) return;
    setSubmitting(true);
    await onAddComment(post._id, commentText.trim());
    setCommentText('');
    setSubmitting(false);
  };

  const isCommentLiked = (comment) => comment.likes?.some(id => String(id?._id || id) === String(userId));

  return (
    <div className="forum-detail-overlay" onClick={onClose}>
      <div className="forum-detail-card" onClick={e => e.stopPropagation()}>
        <div className="forum-detail-header">
          <div className="forum-post-meta" style={{ margin: 0 }}>
            {post && (
              <>
                <span className={`forum-post-flair flair-${post.flair}`}>{post.flair}</span>
                <Avatar user={post.author} size={22} />
                <span className="forum-post-author-name">{post.author?.name}</span>
                <span style={{ color: 'rgba(226,232,240,0.4)' }}>•</span>
                <span style={{ color: 'rgba(226,232,240,0.4)' }}>{timeAgo(post.createdAt)}</span>
              </>
            )}
          </div>
          <button className="forum-detail-close" onClick={onClose}>×</button>
        </div>

        {loading ? (
          <div className="forum-loading" style={{ padding: '3rem' }}>
            <div className="forum-spinner" /><p>Loading…</p>
          </div>
        ) : post ? (
          <div className="forum-detail-body">
            <h2 className="forum-detail-title">{post.title}</h2>
            <div className="forum-detail-content">{post.body}</div>

            {post.recommendedBook && (
              <div className="forum-post-book-rec" style={{ marginBottom: '1rem' }}>
                <span className="forum-post-book-rec-icon">📖</span>
                <span className="forum-post-book-rec-title">{post.recommendedBook.title}</span>
                {post.recommendedBook.author && <span className="forum-post-book-rec-author">by {post.recommendedBook.author}</span>}
              </div>
            )}

            {/* Actions */}
            <div className="forum-detail-actions">
              <button className={`forum-detail-action-btn ${isLiked ? 'liked' : ''}`} onClick={() => onVote(post._id, 'like')}>
                <UpArrow /> {post.likes?.length || 0}
              </button>
              <button className={`forum-detail-action-btn ${isDisliked ? 'disliked' : ''}`} onClick={() => onVote(post._id, 'dislike')}>
                <DownArrow /> {post.dislikes?.length || 0}
              </button>
              <span className="forum-detail-action-btn" style={{ cursor: 'default' }}>
                <ViewIcon /> {post.views || 0} views
              </span>
              {isOwn && (
                <button className="forum-detail-action-btn" style={{ marginLeft: 'auto', color: 'rgba(239,68,68,0.7)' }} onClick={() => onDelete(post._id)}>
                  <TrashIcon /> Delete
                </button>
              )}
              {user?.role === 'admin' && !isOwn && (
                <button className="forum-detail-action-btn" style={{ marginLeft: 'auto', color: 'rgba(239,68,68,0.7)' }} onClick={() => onDelete(post._id)}>
                  <TrashIcon /> Remove
                </button>
              )}
            </div>

            {/* Comments */}
            <div className="forum-comments-section">
              <h4 className="forum-comments-title">💬 {post.comments?.length || 0} Comments</h4>

              {/* Comment form */}
              {token && (
                <form className="forum-comment-form" onSubmit={handleSubmitComment}>
                  <textarea
                    className="forum-comment-input"
                    placeholder="Write a comment…"
                    value={commentText}
                    onChange={e => setCommentText(e.target.value)}
                    rows={1}
                    onInput={e => {
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
                    }}
                  />
                  <button
                    type="submit"
                    className="forum-comment-submit"
                    disabled={!commentText.trim() || submitting}
                  >
                    {submitting ? '…' : 'Reply'}
                  </button>
                </form>
              )}

              {/* Comments list */}
              {(post.comments || []).slice().reverse().map(comment => {
                const cAuthor = comment.author || {};
                const isMine = String(cAuthor._id || cAuthor) === String(userId);
                const isPostOwner = isOwn;
                const canDelete = isMine || isPostOwner || user?.role === 'admin';

                return (
                  <div key={comment._id} className="forum-comment-item">
                    <Avatar user={cAuthor} size={30} className="forum-comment-avatar" />
                    <div className="forum-comment-content">
                      <div className="forum-comment-header">
                        <span className="forum-comment-author">{cAuthor.name || 'User'}</span>
                        {cAuthor.role && cAuthor.role !== 'user' && (
                          <span className={`forum-post-author-role role-${cAuthor.role}`} style={{ fontSize: '0.6rem', padding: '0.08rem 0.3rem' }}>{cAuthor.role}</span>
                        )}
                        <span className="forum-comment-time">{timeAgo(comment.createdAt)}</span>
                      </div>
                      <p className="forum-comment-text">{comment.text}</p>
                      <div className="forum-comment-actions">
                        <button
                          className={`forum-comment-action ${isCommentLiked(comment) ? 'liked' : ''}`}
                          onClick={() => onCommentLike(post._id, comment._id)}
                        >
                          <HeartIcon /> {comment.likes?.length || 0}
                        </button>
                        {canDelete && (
                          <button
                            className="forum-comment-action delete-btn"
                            onClick={() => onDeleteComment(post._id, comment._id)}
                          >
                            <TrashIcon /> Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {(!post.comments || post.comments.length === 0) && (
                <p style={{ color: 'rgba(226,232,240,0.35)', fontSize: '0.88rem', textAlign: 'center', padding: '1.5rem 0' }}>
                  No comments yet. Be the first to reply!
                </p>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};

/* ═══════════════ CREATE POST MODAL ═══════════════ */
const CreatePostModal = ({ token, onClose, onCreated }) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [flair, setFlair] = useState('Discussion');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Book search
  const [bookQuery, setBookQuery] = useState('');
  const [bookResults, setBookResults] = useState([]);
  const [selectedBook, setSelectedBook] = useState(null);
  const [searchingBooks, setSearchingBooks] = useState(false);
  const bookSearchTimeout = useRef(null);

  const searchBooks = async (q) => {
    if (q.length < 2) { setBookResults([]); return; }
    setSearchingBooks(true);
    try {
      const res = await fetch(`${API_BASE}/forum/books/search?q=${encodeURIComponent(q)}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) setBookResults(data.data);
    } catch {
      // ignore
    } finally {
      setSearchingBooks(false);
    }
  };

  const handleBookQueryChange = (val) => {
    setBookQuery(val);
    if (bookSearchTimeout.current) clearTimeout(bookSearchTimeout.current);
    bookSearchTimeout.current = setTimeout(() => searchBooks(val), 350);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!title.trim() || !body.trim()) { setError('Title and body are required'); return; }
    if (title.trim().length < 5) { setError('Title must be at least 5 characters'); return; }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE}/forum`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          flair,
          recommendedBookId: selectedBook?._id || null,
        })
      });
      const data = await res.json();
      if (data.success) {
        onCreated();
      } else {
        setError(data.message || 'Failed to create post');
      }
    } catch (err) {
      setError('Network error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="forum-modal-overlay" onClick={onClose}>
      <div className="forum-modal" onClick={e => e.stopPropagation()}>
        <div className="forum-modal-header">
          <h2>+Create a New Post</h2>
          <button className="forum-modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="forum-modal-body">
            {error && <p style={{ color: '#ef4444', fontSize: '0.85rem', margin: 0 }}>{error}</p>}

            <div className="forum-form-group">
              <label>Title</label>
              <input
                className="forum-form-input"
                placeholder="An interesting title for your post…"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={300}
              />
            </div>

            <div className="forum-form-group">
              <label>Body</label>
              <textarea
                className="forum-form-textarea"
                placeholder="Share your thoughts, ideas, or reviews…"
                value={body}
                onChange={e => setBody(e.target.value)}
                maxLength={10000}
              />
            </div>

            <div className="forum-form-row">
              <div className="forum-form-group" style={{ flex: 1 }}>
                <label>Flair / Category</label>
                <select className="forum-form-select" value={flair} onChange={e => setFlair(e.target.value)}>
                  {FLAIRS.filter(f => f !== 'All').map(f => <option key={f} value={f}>{f}</option>)}
                </select>
              </div>
            </div>

            {/* Book recommendation search */}
            <div className="forum-form-group">
              <label>Recommend a Book (optional)</label>
              {selectedBook ? (
                <div className="forum-selected-book">
                  <span>📖</span>
                  <span style={{ fontWeight: 600 }}>{selectedBook.title}</span>
                  {selectedBook.author && <span style={{ opacity: 0.6 }}>by {selectedBook.author}</span>}
                  <button type="button" className="forum-selected-book-remove" onClick={() => setSelectedBook(null)}>×</button>
                </div>
              ) : (
                <div className="forum-book-search-wrapper">
                  <input
                    className="forum-form-input"
                    placeholder="Search books to recommend…"
                    value={bookQuery}
                    onChange={e => handleBookQueryChange(e.target.value)}
                  />
                  {bookResults.length > 0 && (
                    <div className="forum-book-search-results">
                      {bookResults.map(b => (
                        <button
                          type="button"
                          key={b._id}
                          className="forum-book-search-item"
                          onClick={() => { setSelectedBook(b); setBookResults([]); setBookQuery(''); }}
                        >
                          <span className="forum-book-search-item-title">{b.title}</span>
                          {b.author && <span className="forum-book-search-item-author">by {b.author}</span>}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="forum-modal-footer">
            <button type="button" className="forum-modal-cancel" onClick={onClose}>Cancel</button>
            <button type="submit" className="forum-modal-submit" disabled={submitting}>
              {submitting ? 'Posting…' : 'Post'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ForumPage;
