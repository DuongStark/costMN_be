const express = require('express');
const router = express.Router();
const { authenticateToken } = require('../middleware/auth');
const {
  getCurrentBudget,
  createOrUpdateBudget,
  getBudgetStats,
  getBudgetHistory,
  completeBudgetMonth,
  completeWithGap,
  getSmartBudget,
  getPendingBudgets
} = require('../controllers/budgetController');

// GET /api/budget/current - Lấy budget hiện tại
router.get('/current', authenticateToken, getCurrentBudget);

// POST /api/budget - Tạo hoặc cập nhật budget
router.post('/', authenticateToken, createOrUpdateBudget);

// GET /api/budget/stats - Lấy thống kê chi tiêu theo hũ
router.get('/stats', authenticateToken, getBudgetStats);

// GET /api/budget/history - Lấy lịch sử budget theo tháng
router.get('/history', authenticateToken, getBudgetHistory);

// POST /api/budget/complete - Hoàn thành budget tháng và tạo tháng mới
router.post('/complete', authenticateToken, completeBudgetMonth);

// POST /api/budget/complete-gap - Hoàn thành budget với xử lý khoảng cách thời gian
router.post('/complete-gap', authenticateToken, completeWithGap);

// GET /api/budget/smart - Lấy budget thông minh (hiển thị tháng phù hợp nhất)
router.get('/smart', authenticateToken, getSmartBudget);

// GET /api/budget/pending - Lấy các budget chưa hoàn thành
router.get('/pending', authenticateToken, getPendingBudgets);

module.exports = router;
