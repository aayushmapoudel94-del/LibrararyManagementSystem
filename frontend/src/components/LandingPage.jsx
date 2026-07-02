import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import SiteNav from "./SiteNav.jsx";
import SiteFooter from "./SiteFooter.jsx";

const LandingPage = () => {
  const images = [
    "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
    "https://images.unsplash.com/photo-1532012197267-da84d127e765?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
    "https://images.unsplash.com/photo-1544947950-fa07a98d237f?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
    "https://images.unsplash.com/photo-1521587760476-6c12a4b040da?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80",
  ];

  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % images.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [images.length]);

  return (
    <div className="landing-page">
      <SiteNav isGuest={true} transparent />

      <section
        className="hero landing-hero"
        style={{ backgroundImage: `url(${images[currentImageIndex]})` }}
      >
        <div className="hero-overlay">
          <div className="hero-content">
            <h1 className="hero-title">Discover Your Next Great Read</h1>
            <p className="hero-subtitle">
              Borrow, buy, or read e-books. Donate books and support your community.
              Join BookNest and dive into a world of stories.
            </p>
            <div className="hero-buttons">
              <Link to="/signup">
                <button className="btn-primary">Get Started </button>
              </Link>
              <Link to="/login">
                <button className="btn-secondary">Log In</button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="landing-features">
        <div className="landing-section-inner">
          <h2>Why BookNest?</h2>
          <p className="landing-section-lead">
            One place to borrow, buy, donate, and read. Simple and organized.
          </p>
          <div className="features-grid">
            <Link
              to="/login"
              className="feature-card"
              title="Log in to borrow books"
              aria-label="Borrow Books — log in to continue"
            >
              <div className="feature-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="4" y="3" width="7" height="18" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <rect x="13" y="3" width="7" height="18" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M4 7.5h7" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M13 7.5h7" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </div>
              <h3>Borrow Books</h3>
              <p>Borrow physical and e-books from the library. Return when you're done.</p>
            </Link>
            <Link
              to="/login"
              className="feature-card"
              title="Log in to buy and thrift"
              aria-label="Buy and Thrift — log in to continue"
            >
              <div className="feature-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 7V6a5 5 0 0 1 10 0v1" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <rect x="4" y="7" width="16" height="13" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M9 11h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                  <path d="M9 14h4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
              </div>
              <h3>Buy & Thrift</h3>
              <p>Purchase new books or thrift used ones. Support authors and sustainability.</p>
            </Link>
            <Link
              to="/login"
              className="feature-card"
              title="Log in to donate books"
              aria-label="Donate — log in to continue"
            >
              <div className="feature-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
                  <rect x="3" y="8" width="18" height="12" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M3 12h18" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M12 8v12" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M9.5 4.5A1.75 1.75 0 1 1 12 6.5H8.75A1.25 1.25 0 1 1 9.5 4.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M14.5 4.5A1.75 1.75 0 1 0 12 6.5h3.25A1.25 1.25 0 1 0 14.5 4.5Z" fill="none" stroke="currentColor" strokeWidth="1.4" />
                </svg>
              </div>
              <h3>Donate</h3>
              <p>Give books you no longer need. They go to the community catalog.</p>
            </Link>
            <Link
              to="/login"
              className="feature-card"
              title="Log in to become an author"
              aria-label="Become an Author — log in to continue"
            >
              <div className="feature-icon">
                <svg width="32" height="32" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M4 20h4l9.5-9.5a1.8 1.8 0 0 0-2.5-2.5L5.5 17.5 4 20Z" fill="none" stroke="currentColor" strokeWidth="1.6" />
                  <path d="M13.5 7.5 16 10" stroke="currentColor" strokeWidth="1.6" />
                </svg>
              </div>
              <h3>Become an Author</h3>
              <p>Have books to share? Register as an author from your dashboard and publish your work.</p>
            </Link>
          </div>
        </div>
      </section>

      <section className="landing-cta">
        <div className="landing-section-inner landing-cta-inner">
          <h2>Ready to start?</h2>
          <p>Create a free account and explore the library in minutes.</p>
          <div className="hero-buttons">
            <Link to="/signup">
              <button className="btn-primary">Sign Up Free</button>
            </Link>
            <Link to="/login">
              <button className="btn-secondary" style={{ borderColor: 'white', color: 'white' }}>Log In</button>
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
};

export default LandingPage;
