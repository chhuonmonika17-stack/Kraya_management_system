const express = require('express');
const { auth } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const { reportQuery, exportParams, exportQuery } = require('../validators/admin.validator');
const av = require('../validators/attendance.validator');
const gv = require('../validators/grade.validator');
const teachers = require('../controllers/teacher.controller');
const attendance = require('../controllers/attendance.controller');
const grades = require('../controllers/grade.controller');
const dashboard = require('../controllers/dashboard.controller');
const exportsCtrl = require('../controllers/export.controller');
const leave = require('../controllers/leave.controller');
const lv = require('../validators/leave.validator');
const { idempotent } = require('../utils/idempotency');
const { listQuery } = require('../validators/common');

const router = express.Router();
router.use(auth, authorize('teacher'));

router.get('/dashboard', dashboard.teacher);
router.get('/reports', validate(reportQuery, 'query'), dashboard.teacherReports);
router.get('/exports/:kind', validate(exportParams, 'params'), validate(exportQuery, 'query'), exportsCtrl.teacher);
router.get('/classes', teachers.myClasses);
router.get('/classes/:id/students', validate(idParam, 'params'), teachers.myClassStudents);
router.get('/attendance', validate(av.attendanceQuery, 'query'), attendance.get);
router.put('/attendance', validate(av.attendanceSave), attendance.save);
router.post('/attendance/qr', validate(av.qrOpen), attendance.qrOpen);
router.get('/attendance/qr/:id', validate(idParam, 'params'), attendance.qrGet);
router.post('/attendance/qr/:id/close', validate(idParam, 'params'), attendance.qrClose);
router.get('/grades', validate(gv.gradeQuery, 'query'), grades.get);
router.put('/grades', validate(gv.gradeSave), grades.save);

// leave: answering student requests from my classes
router.get('/leave/students', validate(lv.leaveListQuery, 'query'), leave.listForTeacher);
router.post('/leave/:id/review', validate(idParam, 'params'), validate(lv.leaveReview), leave.review);
// leave: my own requests to the admin
router.get('/leave', validate(lv.leaveListQuery, 'query'), leave.listMine);
router.post('/leave', validate(lv.teacherLeaveCreate), idempotent, leave.teacherCreate);
router.post('/leave/:id/cancel', validate(idParam, 'params'), leave.cancel);

// announcements to the students of my classes
router.get('/announcements', validate(listQuery, 'query'), leave.listAnnouncements);
router.post('/announcements', validate(lv.teacherAnnouncement), idempotent, leave.createAnnouncement);
router.delete('/announcements/:id', validate(idParam, 'params'), leave.removeAnnouncement);

module.exports = router;
