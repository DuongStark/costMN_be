const express = require('express');
const router = express.Router();
const { analyzeTransaction, upload } = require('../controllers/aiController');
const { authenticateToken } = require('../middleware/auth');

// AI analysis route - requires authentication
router.post('/analyze-transaction', authenticateToken, upload.single('image'), analyzeTransaction);

module.exports = router; 