// backend/config/passport.js - Google OAuth Strategy
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const User = require('../models/user');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET;
const BACKEND_URL = (process.env.BACKEND_URL || 'http://localhost:3001').replace(/\/+$/, '');

if (GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: GOOGLE_CLIENT_ID,
        clientSecret: GOOGLE_CLIENT_SECRET,
        callbackURL: `${BACKEND_URL}/api/auth/google/callback`,
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          const email = profile.emails?.[0]?.value;
          const name = profile.displayName || profile.name?.givenName || 'User';
          const profileImage = profile.photos?.[0]?.value || null;

          if (!email) {
            return done(new Error('No email from Google'), null);
          }

          let user = await User.findOne({ $or: [{ email }, { googleId: profile.id }] });

          if (user) {
            if (!user.googleId) {
              user.googleId = profile.id;
              user.isVerified = true;
              if (profileImage) user.profileImage = profileImage;
              await user.save();
            } else if (profileImage && !user.profileImage) {
              user.profileImage = profileImage;
              await user.save();
            }
          } else {
            user = await User.create({
              name,
              email,
              googleId: profile.id,
              isVerified: true,
              profileImage,
            });
          }

          return done(null, user);
        } catch (err) {
          return done(err, null);
        }
      }
    )
  );
}
