import React from 'react';
import { Link } from 'react-router-dom';
import SiteNav from '../components/SiteNav.jsx';
import SiteFooter from '../components/SiteFooter.jsx';
import './AboutUsPage.css';

const PrivacyPolicy = () => {
  return (
    <div className="about-page-wrapper">
      <SiteNav isGuest={true} />

      <section className="about-hero-section">
        <div className="hero-overlay"></div>
        <div className="hero-content">
          <h1 className="hero-title">Privacy Policy</h1>
          <p className="hero-description">How BookNest protects and uses your data</p>
        </div>
      </section>

      <div className="about-content-wrapper">
        <section className="content-section">
          <div className="section-container">
            <p className="section-text" style={{ marginBottom: '1.5rem' }}>
              Last updated: {new Date().toLocaleDateString('en-US')}
            </p>
            <p className="section-text">
              BookNest (“we”, “our”, or “us”) is committed to protecting your privacy. This Privacy Policy 
              explains how we collect, use, disclose, and safeguard your information when you use our 
              library management platform.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Information We Collect</h2>
            <p className="section-text">
              We collect information you provide directly, such as when you create an account, borrow or 
              purchase books, donate books, or contact us. This may include your name, email address, 
              password (encrypted), and reading activity. If you sign in with Google, we receive your 
              name and email from Google.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">How We Use Your Information</h2>
            <p className="section-text">
              We use your information to provide and improve our services, process transactions, 
              manage your library account, send verification emails, personalize your experience, 
              and communicate with you about your account and our platform.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Cookies & Storage</h2>
            <p className="section-text">
              We use localStorage to keep you signed in and remember your preferences. We may use 
              cookies for essential site functionality. Third-party services such as Google OAuth 
              may set their own cookies when you sign in with Google.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Data Security</h2>
            <p className="section-text">
              We use industry-standard measures to protect your data, including encryption of 
              passwords and secure connections (HTTPS). Your personal data is stored securely 
              and accessed only by authorized systems.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Your Rights</h2>
            <p className="section-text">
              You can access and update your account information at any time. You may request 
              deletion of your account and associated data by contacting us. If you have questions 
              about your data, please reach out through our contact channels.
            </p>
          </div>
        </section>

        <section className="content-section">
          <div className="section-container">
            <h2 className="section-title">Contact Us</h2>
            <p className="section-text">
              If you have questions about this Privacy Policy or our practices, please visit our 
              <Link to="/about" style={{ marginLeft: '0.3rem', color: 'var(--color-primary)', textDecoration: 'underline' }}> About</Link> 
              {' '}page or contact us through the support options provided on the site.
            </p>
          </div>
        </section>
      </div>

      <SiteFooter />
    </div>
  );
};

export default PrivacyPolicy;
