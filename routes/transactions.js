const express = require('express');
const router = express.Router();
const {
  getTransactions,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getOverviewStats,
  getDailyStats,
  getCategoryStats
} = require('../controllers/transactionController');
const { authenticateToken } = require('../middleware/auth');
const Transaction = require('../models/Transaction');

// All transaction routes require authentication
router.use(authenticateToken);

// Debug endpoint
router.get('/debug', async (req, res) => {
  try {
    const allTransactions = await Transaction.find({ user: req.user.userId }).sort({ date: -1 });
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    const thisMonthTransactions = allTransactions.filter(t => {
      const transDate = new Date(t.date);
      return transDate.getMonth() === currentMonth && transDate.getFullYear() === currentYear;
    });

    res.json({
      success: true,
      data: {
        totalTransactions: allTransactions.length,
        thisMonthTransactions: thisMonthTransactions.length,
        currentMonth: currentMonth + 1,
        currentYear,
        sampleTransactions: allTransactions.slice(0, 5),
        thisMonthSample: thisMonthTransactions.slice(0, 3)
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// Transaction CRUD routes
router.get('/', getTransactions);
router.post('/', createTransaction);
router.put('/:id', updateTransaction);
router.delete('/:id', deleteTransaction);

// Statistics routes
router.get('/stats/overview', getOverviewStats);
router.get('/stats/daily', getDailyStats);
router.get('/stats/category', getCategoryStats);

module.exports = router;
