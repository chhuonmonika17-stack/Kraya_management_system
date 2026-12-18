const express = require('express');
const { auth } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { uploadPhoto } = require('../middleware/upload');
const { idempotent } = require('../utils/idempotency');
const { idParam, listQuery } = require('../validators/common');
const v = require('../validators/admin.validator');
const sv = require('../validators/student.validator');
const authCtrl = require('../controllers/auth.controller');
const classes = require('../controllers/class.controller');
const subjects = require('../controllers/subject.controller');
const teachers = require('../controllers/teacher.controller');
const students = require('../controllers/student.controller');
const announcements = require('../controllers/announcement.controller');
const dashboard = require('../controllers/dashboard.controller');
const exportsCtrl = require('../controllers/export.controller');
const leave = require('../controllers/leave.controller');
const lv = require('../validators/leave.validator');

const router = express.Router();
router.use(auth, authorize('admin'));

const byId = validate(idParam, 'params');

router.get('/dashboard', dashboard.admin);
router.get('/reports', validate(v.reportQuery, 'query'), dashboard.adminReports);
router.get('/exports/:kind', validate(v.exportParams, 'params'), validate(v.exportQuery, 'query'), exportsCtrl.admin);

router.get('/classes', validate(listQuery, 'query'), classes.list);
router.post('/classes', validate(v.classBody), classes.create);
router.get('/classes/:id', byId, classes.get);
router.put('/classes/:id', byId, validate(v.classBody), classes.update);
router.delete('/classes/:id', byId, classes.remove);

router.get('/subjects', validate(listQuery, 'query'), subjects.list);
router.post('/subjects', validate(v.subjectBody), subjects.create);
router.get('/subjects/:id', byId, subjects.get);
router.put('/subjects/:id', byId, validate(v.subjectBody), subjects.update);
router.delete('/subjects/:id', byId, subjects.remove);

router.get('/teachers', validate(listQuery, 'query'), teachers.list);
router.post('/teachers', validate(v.teacherCreate), idempotent, teachers.create);
router.get('/teachers/:id', byId, teachers.get);
router.put('/teachers/:id', byId, validate(v.teacherUpdate), teachers.update);
router.delete('/teachers/:id', byId, teachers.remove);
router.post('/teachers/:id/photo', byId, uploadPhoto, teachers.uploadPhoto);

router.get('/students', validate(sv.studentListQuery, 'query'), students.list);
router.post('/students', validate(sv.studentCreate), idempotent, students.create);
router.get('/students/:id', byId, students.get);
router.put('/students/:id', byId, validate(sv.studentUpdate), students.update);
router.delete('/students/:id', byId, students.remove);
router.post('/students/:id/photo', byId, uploadPhoto, students.uploadPhoto);

router.get('/class-subjects', validate(v.classSubjectQuery, 'query'), classes.listAssignments);
router.post('/class-subjects', validate(v.classSubjectCreate), classes.createAssignment);
router.patch('/class-subjects/:id', byId, validate(v.classSubjectUpdate), classes.updateAssignment);
router.delete('/class-subjects/:id', byId, classes.deleteAssignment);

router.post('/users/:id/reset-password', byId, authCtrl.resetPassword);

router.get('/announcements', validate(listQuery, 'query'), announcements.list);
router.post('/announcements', validate(v.announcementBody), idempotent, announcements.create);
router.delete('/announcements/:id', byId, announcements.remove);

router.get('/leave', validate(lv.leaveListQuery, 'query'), leave.listForAdmin);
router.post('/leave/:id/review', byId, validate(lv.leaveReview), leave.review);

module.exports = router;
