require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/user');
const connectDB = require('./config/db');

const checkUser = async () => {
    try {
        await connectDB();
        const email = 'admin@example.com';
        const user = await User.findOne({ email });
        
        if (user) {
            console.log('USER_FOUND');
            console.log('Email:', user.email);
            console.log('Role:', user.role);
            console.log('Verified:', user.isVerified);
        } else {
            console.log('USER_NOT_FOUND');
        }
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
};

checkUser();
