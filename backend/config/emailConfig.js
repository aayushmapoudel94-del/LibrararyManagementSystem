// backend/config/emailConfig.js
const nodemailer = require('nodemailer');

function stripQuotes(s) {
  const t = String(s || '').trim();
  if ((t.startsWith('"') && t.endsWith('"')) || (t.startsWith("'") && t.endsWith("'"))) {
    return t.slice(1, -1).trim();
  }
  return t;
}

/** Gmail app passwords are 16 chars; users often paste them with spaces — strip them. */
function getMailCredentials() {
  const user = stripQuotes(process.env.EMAIL_USER || '');
  const pass = stripQuotes(process.env.EMAIL_PASSWORD || '').replace(/\s/g, '');
  return { user, pass };
}

/**
 * Gmail: use explicit SMTP (more reliable than service: 'gmail' with nodemailer 6+).
 * Override with EMAIL_SMTP_HOST / EMAIL_SMTP_PORT / EMAIL_SMTP_SECURE for other providers.
 */
function createTransporter() {
  const { user, pass } = getMailCredentials();
  if (!user || !pass) {
    return null;
  }
  const host = (process.env.EMAIL_SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.EMAIL_SMTP_PORT) || 465;
  const secure =
    process.env.EMAIL_SMTP_SECURE !== undefined
      ? process.env.EMAIL_SMTP_SECURE === 'true' || process.env.EMAIL_SMTP_SECURE === '1'
      : port === 465;

  const base = {
    host,
    port,
    secure,
    auth: { user, pass }
  };

  if (!secure && port === 587) {
    base.requireTLS = true;
  }

  return nodemailer.createTransport({
    ...base,
    connectionTimeout: 20000,
    greetingTimeout: 15000,
    socketTimeout: 20000
  });
}

/** Lazy init so transporter is created after dotenv has loaded (first send or verify). */
let transporter = null;

function getTransporter() {
  const { user, pass } = getMailCredentials();
  if (!user || !pass) return null;
  if (!transporter) transporter = createTransporter();
  return transporter;
}

/** Call after changing EMAIL_* env at runtime (tests). */
function resetTransporter() {
  transporter = null;
}

/**
 * Call on server start — logs whether Gmail accepts credentials (EAUTH = wrong app password / 2FA).
 */
async function verifyEmailConnection() {
  const { user, pass } = getMailCredentials();
  console.log(user, pass)
  if (!user || !pass) {
    console.warn(
      '[email] EMAIL_USER or EMAIL_PASSWORD is missing — verification, login notices, and password-reset emails will not send. ' +
      'Use a Gmail address and an App Password: https://support.google.com/accounts/answer/185833'
    );
    return { ok: false, reason: 'missing_env' };
  }
  const t = getTransporter();
  if (!t) return { ok: false, reason: 'no_transporter' };
  const host = (process.env.EMAIL_SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.EMAIL_SMTP_PORT) || 465;
  console.log(`[email] Verifying SMTP ${host}:${port} as ${user}`);
  try {
    await t.verify();
    console.log('[email] SMTP connection OK —', user);
    if (process.env.SEND_LOGIN_SUCCESS_EMAIL === 'false') {
      console.log('[email] Login success emails disabled (SEND_LOGIN_SUCCESS_EMAIL=false).');
    }
    return { ok: true };
  } catch (err) {
    console.error('[email] SMTP verify failed:', err.message);
    console.error(
      '[email] Fix: enable 2-Step Verification on the Google account, create an App Password, ' +
      'and set EMAIL_PASSWORD to that 16-character password (not your normal Gmail password).'
    );
    return { ok: false, reason: err.message };
  }
}

const getFrontendOrigin = () => {
  try {
    return new URL(process.env.FRONTEND_URL || 'http://localhost:3000').origin;
  } catch {
    return 'http://localhost:3000';
  }
};

async function sendWithTransporter(mailOptions) {
  const { user, pass } = getMailCredentials();
  if (!user || !pass) {
    return {
      success: false,
      error: 'EMAIL_USER and EMAIL_PASSWORD are not set in backend .env'
    };
  }
  const t = getTransporter();
  if (!t) {
    return { success: false, error: 'Email transporter could not be created (check EMAIL_USER / EMAIL_PASSWORD)' };
  }
  try {
    await t.sendMail(mailOptions);
    return { success: true };
  } catch (error) {
    console.error('sendMail error:', error.message);
    if (String(error.message).includes('Invalid login') || String(error.code) === 'EAUTH') {
      return {
        success: false,
        error:
          'Gmail rejected the login (EAUTH). Use an App Password, not your normal Gmail password: https://support.google.com/accounts/answer/185833'
      };
    }
    return { success: false, error: error.message };
  }
}

/** Retries transient SMTP failures; does not retry bad credentials (EAUTH). */
async function sendWithTransporterWithRetry(mailOptions, { maxAttempts = 3 } = {}) {
  let lastResult = { success: false, error: 'No send attempt' };
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    resetTransporter();
    lastResult = await sendWithTransporter(mailOptions);
    if (lastResult.success) return lastResult;
    const err = String(lastResult.error || '');
    if (
      err.includes('EAUTH') ||
      err.includes('Invalid login') ||
      err.includes('not set in backend') ||
      err.includes('could not be created')
    ) {
      return lastResult;
    }
    if (attempt < maxAttempts) {
      console.warn(`[email] Send attempt ${attempt}/${maxAttempts} failed (${lastResult.error}). Retrying…`);
      await new Promise((r) => setTimeout(r, 700 * attempt));
    }
  }
  return lastResult;
}

const sendVerificationEmail = async (userEmail, verificationToken, userName) => {
  const verificationUrl = `${getFrontendOrigin()}/verify-email?token=${verificationToken}`;
  const { user } = getMailCredentials();

  const textBody = [
    `Hi ${userName},`,
    '',
    'Thank you for signing up with BookNest Library.',
    '',
    `Verify your email by opening this link (expires in 24 hours):`,
    verificationUrl,
    '',
    "If you didn't create an account, ignore this email.",
    '',
    '— BookNest Library'
  ].join('\n');

  const mailOptions = {
    from: {
      name: 'BookNest Library',
      address: user
    },
    to: userEmail,
    subject: 'Verify Your Email - BookNest Library',
    text: textBody,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { 
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%); 
            color: white; 
            padding: 30px; 
            text-align: center; 
            border-radius: 10px 10px 0 0; 
          }
          .content { background: white; padding: 30px; border: 1px solid #ddd; }
          .button { 
            display: inline-block; 
            padding: 15px 30px; 
            background-color: #ff6633; 
            color: white; 
            text-decoration: none; 
            border-radius: 5px; 
            margin: 20px 0; 
            font-weight: bold; 
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>BookNest Library</h1>
            <p>Welcome to BookNest!</p>
          </div>
          <div class="content">
            <h2>Hi ${userName},</h2>
            <p>Thank you for signing up with BookNest Library — we're excited to have you join our community of book lovers.</p>
            <p>To complete your registration and unlock full access to our platform, please verify your email address by clicking the button below:</p>
            <center>
              <a href="${verificationUrl}" class="button">Verify Email Address</a>
            </center>
            <p style="font-size: 0.9rem; color: #666; margin-top: 16px;">Or copy this link if the button doesn't work:<br/><strong style="word-break: break-all;">${verificationUrl}</strong></p>
            <p><strong>This link expires in 24 hours.</strong></p>
            <p style="margin-top: 20px; font-size: 0.95rem;">Once verified, you'll be able to:</p>
            <ul style="font-size: 0.95rem; color: #333;">
              <li>Browse our extensive book collection</li>
              <li>Borrow and purchase books</li>
              <li>Manage your reading preferences</li>
            </ul>
            <p>If you did not create this account, you can safely ignore this email.</p>
            <p style="margin-top: 20px; margin-bottom: 0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The BookNest Team</p>
            <p>© 2025 BookNest. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 3 });
  if (result.success) {
    console.log('[email] Verification email sent to:', userEmail);
  }
  return result;
};

const sendPasswordResetEmail = async (userEmail, userName, resetUrl, otpCode) => {
  const { user } = getMailCredentials();

  const mailOptions = {
    from: {
      name: 'BookNest Library',
      address: user
    },
    to: userEmail,
    subject: 'Reset your password - BookNest Library',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 24px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .content { background: white; padding: 24px; border: 1px solid #ddd; }
          .button {
            display: inline-block;
            padding: 14px 28px;
            background-color: #ff6633;
            color: white !important;
            text-decoration: none;
            border-radius: 8px;
            margin: 16px 0;
            font-weight: bold;
          }
          .otp-box {
            font-size: 1.75rem;
            letter-spacing: 0.35em;
            font-weight: 700;
            color: #1a1f3a;
            padding: 12px 16px;
            background: #fff5eb;
            border-radius: 8px;
            display: inline-block;
            margin: 12px 0;
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>BookNest Library</h1>
            <p>Password reset</p>
          </div>
          <div class="content">
            <h2>Hi ${userName || 'Reader'},</h2>
            <p>We received a request to reset the password for your BookNest Library account. If you didn't make this request, you can safely ignore this email.</p>
            <p><strong>To reset your password, use one of the following options:</strong></p>
            
            <h3 style="color: #1a1f3a; margin: 20px 0 12px; font-size: 1rem;">Option 1: Reset Link</h3>
            <p style="font-size: 0.95rem; color: #666; margin-top: 0;">Click the button below to reset your password (link expires in 1 hour):</p>
            <center><a href="${resetUrl}" class="button">Reset Password</a></center>
            <p style="font-size: 0.9rem; color: #666; margin-top: 12px;">Or copy and paste this link:<br/><strong style="word-break: break-all;">${resetUrl}</strong></p>
            
            <h3 style="color: #1a1f3a; margin: 20px 0 12px; font-size: 1rem;">Option 2: Verification Code</h3>
            <p style="font-size: 0.95rem; color: #666; margin-top: 0;">If the link above doesn't work, use this code on the reset password page (expires in 15 minutes):</p>
            <div class="otp-box">${otpCode}</div>
            
            <p style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e5e5; font-size: 0.9rem; color: #666;">
              <strong>Security reminder:</strong> Never share your password or verification codes with anyone. BookNest support will never ask for your password.
            </p>
            <p style="margin-bottom: 0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The BookNest Team</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporter(mailOptions);
  if (result.success) {
    console.log('Password reset email sent to:', userEmail);
  }
  return result;
};

/**
 * Optional security / UX notice after sign-in. Set SEND_LOGIN_SUCCESS_EMAIL=false to disable.
 * @param {'email'|'Google'} signInMethod
 */
const sendLoginSuccessEmail = async (userEmail, userName, signInMethod = 'email') => {
  if (process.env.SEND_LOGIN_SUCCESS_EMAIL === 'false') {
    return { success: true, skipped: true };
  }
  const { user } = getMailCredentials();
  const when = new Date().toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
  const methodLabel =
    signInMethod === 'Google' ? 'Google' : 'email address and password';

  const mailOptions = {
    from: {
      name: 'BookNest Library',
      address: user
    },
    to: userEmail,
    subject: 'You signed in successfully — BookNest Library',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 28px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header .brand { font-size: 1.5rem; font-weight: 700; margin: 0 0 8px; }
          .content { background: #fff; padding: 28px; border: 1px solid #e5e5e5; border-top: none; }
          .success-badge {
            display: inline-block;
            background: #fff5eb;
            color: #c2410c;
            border: 1px solid #ff6633;
            padding: 8px 16px;
            border-radius: 8px;
            font-weight: 700;
            margin: 12px 0;
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <p class="brand">BookNest Library</p>
            <p style="margin:0; opacity:0.95;">Sign-in notification</p>
          </div>
          <div class="content">
            <h2 style="margin-top:0;">Hi ${userName || 'Reader'},</h2>
            <p><span class="success-badge">Logged in successfully</span></p>
            <p>You have successfully signed in to your <strong>BookNest Library</strong> account.</p>
            <div style="background: #f9fafb; padding: 14px; border-left: 4px solid #ff6633; margin: 16px 0; border-radius: 4px;">
              <p style="margin: 6px 0; font-size: 0.95rem;">
                <strong>Sign-in details:</strong><br/>
                <em>Date & time:</em> ${when}<br/>
                <em>Method:</em> ${methodLabel}
              </p>
            </div>
            <p>If this wasn't you, please secure your account immediately by resetting your password or checking your Google account security settings.</p>
            <p style="margin-bottom:0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>This message was sent by BookNest Library.<br/>© BookNest Library</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporter(mailOptions);
  if (result.success) {
    console.log('[email] Login success notice sent to:', userEmail);
  }
  return result;
};

function escapeHtmlPayment(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * After successful online payment (eSewa / Khalti). Fails soft — logs only.
 * @param {Array<{ bookTitle: string, kind: 'purchase_ebook'|'purchase_physical'|'borrow_ebook'|'borrow_physical' }>} lines
 */
const sendPaymentSuccessNotification = async (userEmail, userName, lines) => {
  if (!userEmail || !Array.isArray(lines) || lines.length === 0) {
    return { success: false, error: 'missing_recipient_or_lines' };
  }
  const { user, pass } = getMailCredentials();
  if (!user || !pass) {
    console.warn(
      '[email] Payment receipt not sent: set EMAIL_USER and EMAIL_PASSWORD (Gmail App Password) in backend .env'
    );
    return { success: false, error: 'missing_smtp_credentials' };
  }
  const name = escapeHtmlPayment(userName || 'Reader');

  const today = new Date();
  const startDate = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const endDate = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const bullets = lines.map(({ bookTitle, kind }) => {
    const t = escapeHtmlPayment(bookTitle || 'Your book');
    switch (kind) {
      case 'purchase_ebook':
        return `<p style="margin:14px 0;"><strong>${t}</strong> — <em>e-book</em><br/>Your book is confirmed. Your payment was successful. You now have full access to read this title online. Open <strong>My Library</strong> or the book page to start reading.</p>`;
      case 'purchase_physical':
        return `<p style="margin:14px 0;"><strong>${t}</strong> — <em>physical copy</em><br/>Your book is confirmed. Your payment was successful. Please visit the library during opening hours to collect your book.</p>`;
      case 'borrow_ebook':
        return `<p style="margin:14px 0;"><strong>${t}</strong> — <em>e-book borrow</em><br/>Your book is confirmed. You can access and read this book online. Check <strong>My Library</strong> for access and due dates.</p>`;
      case 'borrow_physical':
        return `<p style="margin:14px 0;"><strong>${t}</strong> — <em>physical borrow</em><br/>Your book is confirmed. Your book will be available from ${startDate} to ${endDate}, so our team will contact you asap.</p>`;
      default:
        return `<p style="margin:14px 0;"><strong>${t}</strong><br/>Your book is confirmed. Thank you for using BookNest.</p>`;
    }
  });

  const mailOptions = {
    from: { name: 'BookNest Library', address: user.trim() },
    to: String(userEmail).trim(),
    subject: 'Borrow & Payment Successful — BookNest Library',
    text: [
      `Hi ${userName || 'Reader'},`,
      '',
      'Your payment was successful and your book is confirmed. Here is what happens next:',
      '',
      ...lines.map(({ bookTitle, kind }) => {
        const t = bookTitle || 'Your book';
        switch (kind) {
          case 'purchase_ebook':
            return `- ${t} (e-book): You can read it online in My Library.`;
          case 'purchase_physical':
            return `- ${t} (physical): Visit the library to collect your copy.`;
          case 'borrow_ebook':
            return `- ${t} (e-book borrow): You can read online; see My Library for details.`;
          case 'borrow_physical':
            return `- ${t} (physical borrow): Your book will be available from ${startDate} to ${endDate}, so our team will contact you asap.`;
          default:
            return `- ${t}: Book confirmed.`;
        }
      }),
      '',
      '— BookNest Library'
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.55; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 24px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .content { background: #fff; padding: 24px; border: 1px solid #e5e5e5; }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0;font-size:1.35rem;">BookNest Library</h1>
            <p style="margin:8px 0 0;opacity:0.95;">Payment confirmed</p>
          </div>
          <div class="content">
            <h2 style="margin-top:0;">Hi ${name},</h2>
            <p>Your payment has been processed successfully. Thank you for supporting BookNest Library! Below is a summary of your transaction:</p>
            <div style="background: #f9fafb; padding: 16px; border-radius: 8px; margin: 16px 0;">
              ${bullets.join('')}
            </div>
            <h3 style="color: #1a1f3a; margin-top: 20px; margin-bottom: 12px; font-size: 1rem;">Next Steps</h3>
            <ul style="font-size: 0.95rem;">
              <li><strong>E-books:</strong> Access and read immediately from your My Library section</li>
              <li><strong>Physical books:</strong> Visit the library during business hours to collect your copy</li>
              <li><strong>Borrowed items:</strong> You'll receive further instructions via email</li>
            </ul>
            <p style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e5e5; font-size: 0.9rem; color: #666;">
              <strong>Questions?</strong> Contact our support team or visit our help center for assistance.
            </p>
            <p style="margin-bottom: 0;">Happy reading!<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>This message was sent because a payment completed on BookNest Library.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 3 });
  if (result.success) {
    console.log('[email] Payment success notification sent to:', userEmail);
  } else {
    console.warn('[email] Payment success notification failed:', result.error);
  }
  return result;
};

const sendBorrowSuccessNotification = async (userEmail, userName, bookTitle, bookType, isDonated = false) => {
  if (!userEmail || !bookTitle) return { success: false, error: 'missing_recipient_or_book' };

  const { user, pass } = getMailCredentials();
  if (!user || !pass) return { success: false, error: 'missing_smtp_credentials' };

  const name = escapeHtmlPayment(userName || 'Reader');
  const t = escapeHtmlPayment(bookTitle);

  const today = new Date();
  const startDate = today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const endDate = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  const deliveryDate = new Date(today.getTime() + 3 * 24 * 60 * 60 * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

  let textMsg = '';
  let htmlMsg = '';

  if (bookType === 'ebook') {
    textMsg = `- ${t} (e-book borrow): Your book is confirmed. You can read online; see My Library for details.`;
    htmlMsg = `<p style="margin:14px 0;"><strong>${t}</strong> — <em>e-book borrow</em><br/>Your book is confirmed. You can access and read this book online. Check <strong>My Library</strong> for access.</p>`;
  } else if (isDonated) {
    // For donated books - only delivery charge
    textMsg = `- ${t} (FREE donated book): Your borrow is confirmed! This is a community donation, so the book is completely FREE. Your book will be delivered by ${deliveryDate}. Delivery charges will be confirmed by our team. We will contact you soon with delivery details.`;
    htmlMsg = `<p style="margin:14px 0;"><strong>${t}</strong> — <em style="color: #16a34a; font-weight: 600;">✓ FREE Donated Book</em><br/>Your borrow is confirmed! This is a community donation, so the book is <strong style="color: #16a34a;">completely FREE</strong>.<br/><br/>Your book will be delivered by <strong>${deliveryDate}</strong>.<br/><br/><strong style="color: #059669;">Note:</strong> Delivery charges will be confirmed and communicated to you via email. Our team will contact you soon with pickup/delivery options and payment details.</p>`;
  } else {
    textMsg = `- ${t} (physical borrow): Your book is confirmed. Your book will be delivered by ${deliveryDate}. Please pay the delivery charge via Cash On Delivery (COD) upon arrival. Our team will contact you soon.`;
    htmlMsg = `<p style="margin:14px 0;"><strong>${t}</strong> — <em>physical borrow</em><br/>Your book is confirmed. Your book will be delivered by <strong>${deliveryDate}</strong>.<br/><br/><strong>Note:</strong> Please pay the delivery charge via <strong>Cash On Delivery (COD)</strong> when the book is delivered to you.</p>`;
  }

  const mailOptions = {
    from: { name: 'BookNest Library', address: user.trim() },
    to: String(userEmail).trim(),
    subject: isDonated ? 'FREE Donated Book Borrow Confirmation — BookNest Library' : 'Borrow Confirmation — BookNest Library',
    text: [
      `Hi ${userName || 'Reader'},`,
      '',
      isDonated ? 'Congratulations! Your free borrow was successful. Here is what happens next:' : 'Your borrow was successful. Here is what happens next:',
      '',
      textMsg,
      '',
      '— BookNest Library'
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.55; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, ${isDonated ? '#16a34a' : '#1a1f3a'} 0%, ${isDonated ? '#15803d' : '#2d3561'} 100%);
            color: white;
            padding: 24px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .content { background: #fff; padding: 24px; border: 1px solid #e5e5e5; }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin:0;font-size:1.35rem;">BookNest Library</h1>
            <p style="margin:8px 0 0;opacity:0.95;">${isDonated ? '✓ FREE Borrow confirmed' : 'Borrow confirmed'}</p>
          </div>
          <div class="content">
            <h2 style="margin-top:0;">Hi ${name},</h2>
            <p>${isDonated ? '🎉 Great news! Your free borrow of a donated book has been confirmed. Here\'s what comes next:' : 'Great news! Your borrow request has been confirmed. Here\'s what comes next:'}</p>
            <div style="background: ${isDonated ? '#f0fdf4' : '#f9fafb'}; padding: 16px; border-radius: 8px; margin: 16px 0; border-left: 4px solid ${isDonated ? '#16a34a' : '#1a1f3a'};">
              ${htmlMsg}
            </div>
            <h3 style="color: #1a1f3a; margin-top: 20px; margin-bottom: 12px; font-size: 1rem;">Important Reminders</h3>
            <ul style="font-size: 0.95rem;">
              <li>Check your <strong>My Library</strong> section for detailed access information and due dates</li>
              <li>Physical borrows are typically available for 14 days</li>
              ${isDonated ? '<li><strong>This is a community donation</strong> — the book is completely free, only delivery arrangements may apply</li>' : ''}
              <li>Any questions? Contact us anytime through the help center</li>
            </ul>
            <p style="margin-top: 20px; margin-bottom: 0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>This message was sent from BookNest Library.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 3 });
  if (result.success) console.log('[email] Borrow success notification sent to:', userEmail);
  return result;
};

const sendLoginOtpEmail = async (userEmail, userName, otpCode) => {
  const { user } = getMailCredentials();

  const mailOptions = {
    from: {
      name: 'BookNest Library',
      address: user
    },
    to: userEmail,
    subject: 'Your Login Verification Code - BookNest Library',
    text: [
      `Hi ${userName || 'Reader'},`,
      '',
      'Here is your login verification code:',
      '',
      `  ${otpCode}`,
      '',
      'This code expires in 5 minutes.',
      '',
      'If you did not attempt to sign in, please ignore this email and consider changing your password.',
      '',
      '— BookNest Library'
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 28px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header .brand { font-size: 1.5rem; font-weight: 700; margin: 0 0 8px; }
          .content { background: #fff; padding: 28px; border: 1px solid #e5e5e5; border-top: none; }
          .otp-box {
            font-size: 2.5rem;
            letter-spacing: 0.5em;
            font-weight: 700;
            color: #1a1f3a;
            padding: 16px 24px;
            background: linear-gradient(135deg, #fff5eb 0%, #fef3c7 100%);
            border-radius: 12px;
            display: inline-block;
            margin: 16px 0;
            border: 2px solid #ff6633;
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
          .warning { color: #b91c1c; font-size: 0.85rem; margin-top: 12px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <p class="brand">BookNest Library</p>
            <p style="margin:0; opacity:0.95;">Login Verification</p>
          </div>
          <div class="content">
            <h2 style="margin-top:0;">Hi ${userName || 'Reader'},</h2>
            <p>A sign-in attempt was made for your BookNest Library account. To complete this sign-in, please enter the verification code below:</p>
            <center>
              <div class="otp-box">${otpCode}</div>
            </center>
            <p><strong>This code expires in 5 minutes.</strong></p>
            <p style="padding: 14px; background: #fef2f2; border-left: 4px solid #dc2626; border-radius: 4px; font-size: 0.95rem; color: #7f1d1d;">
              <strong>Security notice:</strong> If you did not attempt to sign in, your account may have been compromised. Please change your password immediately.
            </p>
            <p style="margin-top: 20px; margin-bottom: 0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The BookNest Team</p>
            <p>© BookNest Library. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 2 });
  if (result.success) {
    console.log('[email] Login OTP sent to:', userEmail);
  }
  return result;
};

// Send signup verification OTP
const sendSignupOtpEmail = async (userEmail, userName, otpCode) => {
  const { user } = getMailCredentials();

  const mailOptions = {
    from: {
      name: 'BookNest Library',
      address: user
    },
    to: userEmail,
    subject: 'Verify Your Email - BookNest Library',
    text: [
      `Hi ${userName},`,
      '',
      'Thank you for signing up with BookNest Library!',
      '',
      'To complete your registration, please verify your email with this code:',
      '',
      `  ${otpCode}`,
      '',
      'This code expires in 5 minutes.',
      '',
      'If you did not create an account, please ignore this email.',
      '',
      '— BookNest Library'
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 28px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header .brand { font-size: 1.5rem; font-weight: 700; margin: 0 0 8px; }
          .content { background: #fff; padding: 28px; border: 1px solid #e5e5e5; border-top: none; }
          .otp-box {
            font-size: 2.5rem;
            letter-spacing: 0.5em;
            font-weight: 700;
            color: #1a1f3a;
            padding: 16px 24px;
            background: linear-gradient(135deg, #fff5eb 0%, #fef3c7 100%);
            border-radius: 12px;
            display: inline-block;
            margin: 16px 0;
            border: 2px solid #ff6633;
          }
          .footer { text-align: center; margin-top: 20px; color: #666; font-size: 0.9rem; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <p class="brand">BookNest Library</p>
            <p style="margin:0; opacity:0.95;">Welcome! Verify Your Email</p>
          </div>
          <div class="content">
            <h2 style="margin-top:0;">Hi ${userName},</h2>
            <p>Welcome to BookNest Library! Thank you for signing up — we're delighted to have you join our community of book lovers.</p>
            <p>To complete your registration and start exploring our collection, please verify your email address using the code below:</p>
            <center>
              <div class="otp-box">${otpCode}</div>
            </center>
            <p><strong>This code expires in 5 minutes.</strong></p>
            <p style="margin-top: 16px;">Once you've verified your email, you'll be able to:</p>
            <ul style="font-size: 0.95rem;">
              <li>Browse and search thousands of books</li>
              <li>Borrow books from our collection</li>
              <li>Purchase e-books and physical copies</li>
              <li>Track your reading progress</li>
            </ul>
            <p style="margin-top: 16px;">If you did not create this account, you can safely ignore this email.</p>
            <p style="margin-top: 20px; margin-bottom: 0;">Best regards,<br/>The BookNest Team</p>
          </div>
          <div class="footer">
            <p>Best regards,<br>The BookNest Team</p>
            <p>© BookNest Library. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 3 });
  if (result.success) {
    console.log('[email] Signup OTP sent to:', userEmail);
  }
  return result;
};

const sendPhysicalBorrowPaymentConfirmation = async (userEmail, userName, bookTitle, borrowAmount) => {
  if (!userEmail || !userName || !bookTitle) return { success: false, error: 'missing_required_fields' };

  const { user } = getMailCredentials();
  if (!user) return { success: false, error: 'missing_smtp_credentials' };

  const name = escapeHtmlPayment(userName);
  const title = escapeHtmlPayment(bookTitle);
  
  // Calculate dates
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const dueDate = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
  
  const pickupDate = tomorrow.toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
  
  const dueDateStr = dueDate.toLocaleDateString('en-US', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  const mailOptions = {
    from: { name: 'BookNest Library', address: user.trim() },
    to: String(userEmail).trim(),
    subject: 'Borrow Confirmation - BookNest Library',
    text: [
      `Dear ${userName},`,
      '',
      'Thank you for borrowing from BookNest Library! We are so glad to have you as part of our reading community. Your payment has been received and your book is all set.',
      '',
      `Your book will be available for pickup starting ${pickupDate}, and the borrow period runs through ${dueDateStr}. One of our team members will also reach out to you soon to assist you further.`,
      '',
      'When you come in to collect your book, please remember to bring one valid identification document with you. This could be your Citizenship Certificate, National Identity Card (NID), Passport, Driver\'s License, or any other government-issued photo ID. We require this for all physical borrowings just to make sure everything is safe and accounted for.',
      '',
      'Our library is open Sunday through Friday from 9:00 AM to 6:00 PM, and on Saturdays from 10:00 AM to 4:00 PM. Just head to the front desk and our staff will be happy to help you.',
      '',
      'If you have any questions before your visit, feel free to reach out to us at support@booknest.com. We are always here to help.',
      '',
      'Happy reading! We hope you enjoy every page!',
      '',
      'Warm regards,',
      'The BookNest Library Team'
    ].join('\n'),
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 650px; margin: 0 auto; padding: 20px; }
          .header {
            background: linear-gradient(135deg, #1a1f3a 0%, #2d3561 100%);
            color: white;
            padding: 30px;
            text-align: center;
            border-radius: 10px 10px 0 0;
          }
          .header h1 { margin: 0; font-size: 1.8rem; }
          .header p { margin: 8px 0 0 0; opacity: 0.95; font-size: 1rem; }
          .content { background: #fff; padding: 30px; border-left: 1px solid #ddd; border-right: 1px solid #ddd; border-bottom: 1px solid #ddd; }
          .content h2 { margin-top: 0; color: #1a1f3a; }
          .info-box {
            background: #f0f9ff;
            border-left: 4px solid #2563eb;
            padding: 16px;
            margin: 16px 0;
            border-radius: 4px;
          }
          .info-box h3 { margin: 0 0 8px 0; color: #1a1f3a; font-size: 0.95rem; }
          .info-box p { margin: 6px 0; font-size: 0.95rem; }
          .pickup-section {
            background: #fef3c7;
            border: 2px solid #fbbf24;
            padding: 20px;
            border-radius: 8px;
            margin: 20px 0;
          }
          .pickup-section h3 { margin-top: 0; color: #b45309; font-size: 1.1rem; }
          .pickup-date { 
            font-size: 1.3rem; 
            font-weight: bold; 
            color: #b45309;
            margin: 12px 0;
          }
          .requirement-box {
            background: #fee2e2;
            border-left: 4px solid #dc2626;
            padding: 16px;
            margin: 16px 0;
            border-radius: 4px;
          }
          .requirement-box h3 { margin: 0 0 8px 0; color: #991b1b; font-size: 0.95rem; }
          .requirement-box p { margin: 6px 0; font-size: 0.9rem; color: #7f1d1d; }
          .requirement-box ul { margin: 10px 0; padding-left: 20px; }
          .requirement-box li { margin: 4px 0; font-size: 0.9rem; color: #7f1d1d; }
          .library-hours {
            background: #ecfdf5;
            border-left: 4px solid #059669;
            padding: 16px;
            margin: 16px 0;
            border-radius: 4px;
          }
          .library-hours h3 { margin: 0 0 8px 0; color: #065f46; font-size: 0.95rem; }
          .library-hours p { margin: 6px 0; font-size: 0.9rem; color: #065f46; }
          .contact-section {
            background: #f3f4f6;
            padding: 16px;
            margin: 16px 0;
            border-radius: 8px;
            text-align: center;
          }
          .contact-section p { margin: 6px 0; font-size: 0.9rem; }
          .contact-section a { color: #2563eb; text-decoration: none; font-weight: bold; }
          .footer { 
            text-align: center; 
            margin-top: 30px; 
            color: #666; 
            font-size: 0.9rem;
            background: #f9fafb;
            padding: 20px;
            border-radius: 0 0 10px 10px;
          }
          .footer p { margin: 4px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>📚 BookNest Library</h1>
            <p>Borrow Confirmation</p>
          </div>
          <div class="content">
            <h2>Dear ${name},</h2>
            
            <p>Thank you for borrowing from <strong>BookNest Library</strong>! We are so glad to have you as part of our reading community. Your payment has been received and your book is all set.</p>

            <div class="info-box">
              <h3>📖 Book Details</h3>
              <p><strong>Book:</strong> ${title}</p>
              <p><strong>Borrow Amount:</strong> Rs. ${borrowAmount}</p>
            </div>

            <div class="pickup-section">
              <h3>📅 Pickup Information</h3>
              <p>Your book will be available for pickup starting:</p>
              <div class="pickup-date">${pickupDate}</div>
              <p><strong>Borrow Period:</strong> Until ${dueDateStr}</p>
              <p style="margin-top: 12px; font-size: 0.9rem;">One of our team members will also reach out to you soon to assist you further.</p>
            </div>

            <div class="requirement-box">
              <h3>🆔 Important: ID Document Required</h3>
              <p>When you come in to collect your book, please bring <strong>one valid identification document</strong>. This could be:</p>
              <ul>
                <li>Citizenship Certificate</li>
                <li>National Identity Card (NID)</li>
                <li>Passport</li>
                <li>Driver's License</li>
                <li>Any other government-issued photo ID</li>
              </ul>
              <p>We require this for all physical borrowings to ensure everything is safe and accounted for.</p>
            </div>

            <div class="library-hours">
              <h3>🕒 Library Hours</h3>
              <p><strong>Sunday — Friday:</strong> 9:00 AM to 6:00 PM</p>
              <p><strong>Saturday:</strong> 10:00 AM to 4:00 PM</p>
              <p style="margin-top: 12px;">Just head to the front desk and our staff will be happy to help you.</p>
            </div>

            <div class="contact-section">
              <p>If you have any questions before your visit, feel free to reach out to us.</p>
              <p>📧 <a href="mailto:support@booknest.com">support@booknest.com</a></p>
              <p style="font-size: 0.85rem; color: #999;">We are always here to help!</p>
            </div>

            <p style="margin-top: 24px; font-size: 1.05rem; color: #059669;">
              <strong>Happy reading!</strong> We hope you enjoy every page! 📖
            </p>
          </div>
          <div class="footer">
            <p><strong>Warm regards,</strong></p>
            <p>The BookNest Library Team</p>
            <p style="margin-top: 12px; font-size: 0.85rem; color: #999;">© BookNest Library. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `
  };

  const result = await sendWithTransporterWithRetry(mailOptions, { maxAttempts: 3 });
  if (result.success) {
    console.log('[email] Physical borrow payment confirmation sent to:', userEmail);
  }
  return result;
};

module.exports = {
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendLoginSuccessEmail,
  sendLoginOtpEmail,
  sendSignupOtpEmail,
  sendPaymentSuccessNotification,
  sendBorrowSuccessNotification,
  sendPhysicalBorrowPaymentConfirmation,
  verifyEmailConnection,
  getMailCredentials,
  resetTransporter
};
