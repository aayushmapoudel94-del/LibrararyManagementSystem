import React from 'react';
import { Link } from 'react-router-dom';

const SiteFooter = () => (
  <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-grid">
        <div className="site-footer-brand">
          <img
            src="/images/logo.png"
            alt="BookNest logo"
            className="site-footer-logo-img"
          />
          <strong>BookNest</strong>
          <p>Your gateway to endless literary adventures. Borrow, buy, donate, and read.</p>
        </div>
        <div className="site-footer-col">
          <h4>Explore</h4>
          <Link to="/">Home</Link>
          <Link to="/about">About Us</Link>
          <Link to="/homepage">Browse Books</Link>
          <Link to="/donate">Donate</Link>
        </div>
        <div className="site-footer-col">
          <h4>Account</h4>
          <Link to="/login">Log In</Link>
          <Link to="/signup">Sign Up</Link>
          <Link to="/my-library">My Library</Link>
        </div>
        <div className="site-footer-col">
          <h4>Legal</h4>
          <Link to="/about">About</Link>
          <Link to="/privacy">Privacy Policy</Link>
          <a href="/#features">Features</a>
        </div>
      </div>
      <div className="site-footer-bottom">
        <p>&copy; {new Date().getFullYear()} BookNest. All rights reserved.</p>
      </div>
    </div>
  </footer>
);

export default SiteFooter;
 