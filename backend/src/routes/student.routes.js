// Mounted at /api/me — the logged-in student's own data only.
const express = require('express');
const { auth } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const me = require('../controllers/me.controller');
const dashboard = require('../controllers/dashboard.controller');
const attendance = require('../controllers/attendance.controller');
const validate = require('../middleware/validate');
const { qrScan } = require('../validators/attendance.validator');
const { scanLimiter } = require('../middleware/rateLimiter');
const { idempotent } = require('../utils/idempotency');
const { idParam } = require('../validators/common');
const lv = require('../validators/leave.validator');
const leave = require('../controllers/leave.controller');

const router = express.Router();
router.use(auth, authorize('student'));

router.get('/dashboard', dashboard.student);
router.get('/profile', me.profile);
router.get('/grades', me.grades);
router.get('/attendance', me.attendance);
router.post('/attendance/scan', scanLimiter, validate(qrScan), attendance.qrScan);
router.get('/subjects', me.subjects);
router.get('/report-card', me.reportCard);

// permission (leave) requests to my class teachers
router.get('/leave', validate(lv.leaveListQuery, 'query'), leave.listMine);
router.post('/leave', validate(lv.studentLeaveCreate), idempotent, leave.studentCreate);
router.post('/leave/:id/cancel', validate(idParam, 'params'), leave.cancel);

module.exports = router;
