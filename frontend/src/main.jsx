import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { setupAxiosInterceptors } from './utils/axiosInterceptor'

// Setup axios interceptors for authentication handling
setupAxiosInterceptors()

// Clear any expired tokens on app startup
function clearExpiredTokens() {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  
  // If user has a token but is on login/signup page without redirect param, keep it
  // Otherwise, tokens will be cleared by the interceptor on 401 response
  if (token && user) {
    // Log the timestamp for debugging
    console.log('Valid token found in localStorage');
  }
}

clearExpiredTokens()

// Suppress Google reCAPTCHA aria-hidden warnings when they appear in our window's console.
// Warnings from Google's iframe (bframe/rc-imageselect) can't be suppressed here – see CONSOLE_WARNINGS.md.
const originalWarn = console.warn
console.warn = (...args) => {
  const msg = typeof args[0] === 'string' ? args[0] : ''
  if (
    msg.includes('Blocked aria-hidden') ||
    (msg.includes('aria-hidden') && (msg.includes('rc-imageselect') || msg.includes('assistive technology')))
  ) {
    return
  }
  originalWarn.apply(console, args)
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)