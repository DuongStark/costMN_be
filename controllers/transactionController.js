const Transaction = require('../models/Transaction');
const moment = require('moment');
const mongoose = require('mongoose');

/**
 * Get all transactions with optional filtering
 */
const getTransactions = async (req, res) => {
  try {
    const { 
      startDate, 
      endDate, 
      type, 
      category, 
      keyword 
    } = req.query;

    // Build filter object
    let filter = {
      user: req.user.userId // Filter by current user
    };

    // Date range filter
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }

    // Type filter
    if (type && type !== 'all') {
      filter.type = type;
    }

    // Category filter
    if (category && category !== 'all') {
      filter.category = category;
    }

    // Keyword search in description and notes
    if (keyword) {
      filter.$or = [
        { description: { $regex: keyword, $options: 'i' } },
        { notes: { $regex: keyword, $options: 'i' } }
      ];
    }

    console.log('🔍 Transaction Query Debug:');
    console.log('Filter:', JSON.stringify(filter, null, 2));
    console.log('User ID:', req.user.userId);

    const transactions = await Transaction.find(filter)
      .sort({ date: -1 })
      .lean();

    console.log('Found transactions:', transactions.length);
    if (transactions.length > 0) {
      console.log('Sample transaction:', transactions[0]);
    }

    res.json({
      success: true,
      data: transactions,
      count: transactions.length
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching transactions',
      error: error.message
    });
  }
};

/**
 * Create a new transaction
 */
const createTransaction = async (req, res) => {
  try {
    const transactionData = {
      ...req.body,
      user: req.user.userId // Add user ID
    };
    
    const transaction = new Transaction(transactionData);
    await transaction.save();

    res.status(201).json({
      success: true,
      data: transaction,
      message: 'Transaction created successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error creating transaction',
      error: error.message
    });
  }
};

/**
 * Update an existing transaction
 */
const updateTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find transaction and ensure it belongs to current user
    const transaction = await Transaction.findOne({
      _id: id,
      user: req.user.userId
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    // Update transaction
    const updatedTransaction = await Transaction.findByIdAndUpdate(
      id,
      req.body,
      { new: true, runValidators: true }
    );

    res.json({
      success: true,
      data: updatedTransaction,
      message: 'Transaction updated successfully'
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: 'Error updating transaction',
      error: error.message
    });
  }
};

/**
 * Delete a transaction
 */
const deleteTransaction = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Find transaction and ensure it belongs to current user
    const transaction = await Transaction.findOne({
      _id: id,
      user: req.user.userId
    });

    if (!transaction) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found'
      });
    }

    await Transaction.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Transaction deleted successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error deleting transaction',
      error: error.message
    });
  }
};

/**
 * Get overview statistics
 */
const getOverviewStats = async (req, res) => {
  try {
    const currentDate = moment();
    const startOfMonth = currentDate.clone().startOf('month').toDate();
    const endOfMonth = currentDate.clone().endOf('month').toDate();
    
    // Previous month for comparison
    const startOfPrevMonth = currentDate.clone().subtract(1, 'month').startOf('month').toDate();
    const endOfPrevMonth = currentDate.clone().subtract(1, 'month').endOf('month').toDate();

    // Current month aggregation
    const userObjectId2 = new mongoose.Types.ObjectId(req.user.userId);
    
    const currentMonthStats = await Transaction.aggregate([
      {
        $match: {
          user: userObjectId2,
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' }
        }
      }
    ]);

    // Previous month aggregation
    const prevMonthStats = await Transaction.aggregate([
      {
        $match: {
          user: userObjectId2,
          date: { $gte: startOfPrevMonth, $lte: endOfPrevMonth }
        }
      },
      {
        $group: {
          _id: '$type',
          total: { $sum: '$amount' }
        }
      }
    ]);

    // Calculate totals
    let currentIncome = 0;
    let currentExpenses = 0;
    let prevExpenses = 0;

    currentMonthStats.forEach(stat => {
      if (stat._id === 'income') currentIncome = stat.total;
      if (stat._id === 'expense') currentExpenses = stat.total;
    });

    prevMonthStats.forEach(stat => {
      if (stat._id === 'expense') prevExpenses = stat.total;
    });

    // Calculate average daily spending
    const daysInMonth = currentDate.daysInMonth();
    const averageDaily = currentExpenses / daysInMonth;

    // Calculate comparison percentage with detailed logging
    let comparisonPercentage = 0;
    
    if (prevExpenses > 0) {
      comparisonPercentage = ((currentExpenses - prevExpenses) / prevExpenses) * 100;
    } else if (currentExpenses > 0 && prevExpenses === 0) {
      comparisonPercentage = null; // Will be handled in frontend
    } else {
      comparisonPercentage = 0;
    }

    res.json({
      success: true,
      data: {
        totalIncome: currentIncome,
        totalExpenses: currentExpenses,
        averageDaily: averageDaily,
        comparisonPercentage: comparisonPercentage
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching overview stats',
      error: error.message
    });
  }
};

/**
 * Get daily expense data for heatmap
 */
const getDailyStats = async (req, res) => {
  try {
    const currentDate = moment();
    const startOfMonth = currentDate.clone().startOf('month').toDate();
    const endOfMonth = currentDate.clone().endOf('month').toDate();

    console.log('🔍 Dashboard Debug - Daily Stats:');
    console.log('Date range:', startOfMonth, 'to', endOfMonth);
    console.log('User ID:', req.user.userId);

    const userObjectId = new mongoose.Types.ObjectId(req.user.userId);

    const dailyStats = await Transaction.aggregate([
      {
        $match: {
          user: userObjectId,
          type: 'expense',
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      {
        $group: {
          _id: { $dayOfMonth: '$date' },
          total: { $sum: '$amount' }
        }
      },
      {
        $sort: { '_id': 1 }
      }
    ]);

    console.log('Daily stats result:', dailyStats);

    res.json({
      success: true,
      data: dailyStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching daily stats',
      error: error.message
    });
  }
};

/**
 * Get category-wise expense data for pie chart
 */
const getCategoryStats = async (req, res) => {
  try {
    const currentDate = moment();
    const startOfMonth = currentDate.clone().startOf('month').toDate();
    const endOfMonth = currentDate.clone().endOf('month').toDate();

    console.log('🔍 Dashboard Debug - Category Stats:');
    console.log('Date range:', startOfMonth, 'to', endOfMonth);
    console.log('User ID:', req.user.userId);

    const userObjectId = new mongoose.Types.ObjectId(req.user.userId);

    const categoryStats = await Transaction.aggregate([
      {
        $match: {
          user: userObjectId,
          type: 'expense',
          date: { $gte: startOfMonth, $lte: endOfMonth }
        }
      },
      {
        $group: {
          _id: '$category',
          total: { $sum: '$amount' }
        }
      },
      {
        $sort: { total: -1 }
      }
    ]);

    console.log('Category stats result:', categoryStats);

    res.json({
      success: true,
      data: categoryStats
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error fetching category stats',
      error: error.message
    });
  }
};

module.exports = {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getOverviewStats,
  getDailyStats,
  getCategoryStats
};
