// backend/models/reservation.js — physical book waitlist when all copies are out
const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    book: { type: mongoose.Schema.Types.ObjectId, ref: 'Book', required: true },
    status: {
      type: String,
      enum: ['pending', 'cancelled'],
      default: 'pending'
    }
  },
  { timestamps: true }
);

reservationSchema.index({ book: 1, status: 1, createdAt: 1 });
reservationSchema.index({ user: 1, book: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
