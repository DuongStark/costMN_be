const mongoose = require('mongoose');

/**
 * Transaction Schema for expense tracking
 * Supports both income and expense transactions
 */
const transactionSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  type: {
    type: String,
    required: true,
    enum: ['income', 'expense'],
    lowercase: true
  },
  category: {
    type: String,
    required: true,
    trim: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  description: {
    type: String,
    required: true,
    trim: true
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  }
}, {
  timestamps: true // Adds createdAt and updatedAt fields
});

// Index for better query performance
transactionSchema.index({ user: 1, date: -1, type: 1, category: 1 });

module.exports = mongoose.model('Transaction', transactionSchema);
