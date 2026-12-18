const express = require('express');
const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { auth } = require('../middleware/auth');
const photo = require('../controllers/photo.controller');

const router = express.Router();

router.get('/health', async (req, res, next) => {
  try {
    await pool.query('SELECT 1');
    return res.json({
      success: true,
      data: {
        status: 'ok',
        database: 'connected',
      },
    });
  } catch (error) {
    console.error('Health check DB error:', error.code, error.message);
    return next(new ApiError(503, 'Database connection unavailable'));
  }
});

router.use('/auth', require('./auth.routes'));
router.use('/admin', require('./admin.routes'));
router.use('/teacher', require('./teacher.routes'));
router.use('/me', require('./student.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/chat', require('./chat.routes'));
router.get('/photos/:filename', auth, photo.serve);

module.exports = router;
