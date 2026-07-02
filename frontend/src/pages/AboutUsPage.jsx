import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import SiteNav from "../components/SiteNav.jsx";
import SiteFooter from "../components/SiteFooter.jsx";
import './AboutUsPage.css';

const AboutUsPage = () => {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const userData = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (!userData || !token) {
      setUser(null);
      return;
    }

    try {
      setUser(JSON.parse(userData));
    } catch {
      setUser(null);
    }
  }, []);

  return (
    <div className="about-page-wrapper">
      <SiteNav isGuest={!user} user={user} />

      {/* Hero Section */}
      <section className="about-hero-section">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1 className="hero-title">About BookNest</h1>
          <p className="hero-description">Your Gateway to Endless Literary Adventures</p>
        </div>
      </section>

      {/* Main Content */}
      <div className="about-content-wrapper">
        {/* Our Story */}
        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Our Story</h2>
            <p className="section-text">
              BookNest was born from a simple idea: make reading more accessible and enjoyable for everyone. 
              We believe that books have the power to transform lives, spark imagination, and connect people 
              across the world. Our platform combines cutting-edge technology with a passion for literature 
              to create the ultimate digital library experience.
            </p>
          </div>
        </section>

        {/* Mission & Vision */}
        <section className="mission-vision-section">
          <div className="section-container">
            <div className="cards-grid">
              <div className="info-card">
                <div className="card-icon">🎯</div>
                <h3 className="card-title">Our Mission</h3>
                <p className="card-text">
                  To democratize access to knowledge by providing a seamless platform where readers 
                  can discover, manage, and enjoy their favorite books anytime, anywhere.
                </p>
              </div>
              <div className="info-card">
                <div className="card-icon">🌟</div>
                <h3 className="card-title">Our Vision</h3>
                <p className="card-text">
                  To become the world's most trusted digital library platform, connecting millions 
                  of readers with the stories that matter most to them.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* What We Offer */}
        <section className="features-section">
          <div className="section-container">
            <h2 className="section-title">What We Offer</h2>
            <div className="features-grid">
              <div className="feature-item">
                <div className="feature-icon">📚</div>
                <h3>Vast E-Book Collection</h3>
                <p>Access thousands of books across all genres and categories</p>
              </div>
              <div className="feature-item">
                <div className="feature-icon">💼</div>
                <h3>Personal Library</h3>
                <p>Organize and manage your collection with smart tools</p>
              </div>
              <div className="feature-item">
                <div className="feature-icon">🔍</div>
                <h3>Smart Search</h3>
                <p>Find your next favorite book with intelligent recommendations</p>
              </div>
              <div className="feature-item">
                <div className="feature-icon">📱</div>
                <h3>Multi-Device Sync</h3>
                <p>Read seamlessly across all your devices</p>
              </div>
            </div>
          </div>
        </section>

        {/* Why Choose Us */}
        <section className="why-choose-section">
          <div className="section-container">
            <h2 className="section-title">Why Choose BookNest?</h2>
            <div className="benefits-list">
              <div className="benefit-item">
                <span className="benefit-number">01</span>
                <div className="benefit-content">
                  <h4>User-Friendly Interface</h4>
                  <p>Intuitive design that makes browsing and reading effortless</p>
                </div>
              </div>
              <div className="benefit-item">
                <span className="benefit-number">02</span>
                <div className="benefit-content">
                  <h4>Always Updated</h4>
                  <p>New books and features added regularly</p>
                </div>
              </div>
              <div className="benefit-item">
                <span className="benefit-number">03</span>
                <div className="benefit-content">
                  <h4>Community Driven</h4>
                  <p>Connect with fellow readers and share recommendations</p>
                </div>
              </div>
              <div className="benefit-item">
                <span className="benefit-number">04</span>
                <div className="benefit-content">
                  <h4>Secure & Private</h4>
                  <p>Your data and reading habits are protected</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="cta-section">
          <div className="cta-container">
            <h2>Ready to Start Your Reading Journey?</h2>
            <p>Join thousands of readers who have already discovered their next great read on BookNest</p>
            <div className="cta-buttons">
              <Link to="/signup" className="cta-btn-primary">Get Started </Link>
              <Link to="/login" className="cta-btn-secondary">Log In</Link>
            </div>
          </div>
        </section>
      </div>

      <SiteFooter />
    </div>
  );
};

export default AboutUsPage;