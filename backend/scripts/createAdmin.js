// Script to create or update an admin user
// Usage: node scripts/createAdmin.js <email> <password> <name>

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/user');
const connectDB = require('../config/db');

const createAdmin = async () => {
  try {
    await connectDB();

    const email = process.argv[2] || 'admin@example.com';
    const password = process.argv[3] || 'admin123';
    const name = process.argv[4] || 'Admin User';

    console.log('Creating/Updating admin user...');
    console.log(`Email: ${email}`);
    console.log(`Name: ${name}`);

    let user = await User.findOne({ email });

    if (user) {
      user.role = 'admin';
      user.isVerified = true;
      user.isActive = true;
      if (password) {
        user.password = password;
      }
      if (name) {
        user.name = name;
      }
      await user.save();
      console.log(' Existing user updated to admin role');
    } else {
      user = new User({
        name,
        email,
        password,
        role: 'admin',
        isVerified: true,
        isActive: true
      });
      await user.save();
      console.log('New admin user created');
    }

    console.log('\n Admin User Details:');
    console.log(`   Email: ${user.email}`);
    console.log(`   Name: ${user.name}`);
    console.log(`   Role: ${user.role}`);
    console.log(`   Verified: ${user.isVerified}`);
    console.log('\n Admin user is ready!');
    console.log('\nYou can now login at: http://localhost:3000/admin/login');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);

    process.exit(0);
  } catch (error) {
    console.error(' Error creating admin user:', error);
    process.exit(1);
  }
};

createAdmin();
