// Script to create or update an author user (any email can be an author)
// Usage: node scripts/createAuthor.js <email> [password] [name]
// Example: node scripts/createAuthor.js myname@gmail.com mypass "My Name"

require('dotenv').config();
const User = require('../models/user');
const connectDB = require('../config/db');

const createAuthor = async () => {
  try {
    await connectDB();

    const email = process.argv[2];
    const password = process.argv[3] || 'author123';
    const name = process.argv[4] || 'Author User';

    if (!email) {
      console.log('Usage: node scripts/createAuthor.js <email> [password] [name]');
      console.log('Example: node scripts/createAuthor.js you@example.com mypass "Your Name"');
      console.log('Author access is by role only — any email you pass will become an author.');
      process.exit(1);
    }

    console.log('Creating/Updating author user (any email can be author)...');
    console.log(`Email: ${email}`);
    console.log(`Name: ${name}`);

    let user = await User.findOne({ email });

    if (user) {
      user.role = 'author';
      user.isVerified = true;
      user.isActive = true;
      if (password) {
        user.password = password;
      }
      if (name) {
        user.name = name;
      }
      await user.save();
      console.log(' Existing user updated to author role');
    } else {
      user = new User({
        name,
        email,
        password,
        role: 'author',
        isVerified: true,
        isActive: true
      });
      await user.save();
      console.log(' New author user created');
    }

    console.log('\n Author User Details:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Name: ${user.name}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Verified: ${user.isVerified}`);
    console.log('\nAuthor user is ready!');
    console.log('\n You can now login at: http://localhost:3000/login');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log('\n After login, go to: http://localhost:3000/author/dashboard');

    process.exit(0);
  } catch (error) {
    console.error('Error creating author user:', error);
    process.exit(1);
  }
};

createAuthor();
