const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/leave.service');
const notifications = require('../services/notification.service');

// the requester's own requests (student or teacher)
exports.listMine = asyncHandler(async (req, res) => ok(res, await service.listMine(req.user.id, req.query)));
exports.cancel = asyncHandler(async (req, res) => ok(res, await service.cancel(req.user.id, req.params.id)));
exports.studentCreate = asyncHandler(async (req, res) => ok(res, await service.createStudentRequest(req.user, req.body), 201));
exports.teacherCreate = asyncHandler(async (req, res) => ok(res, await service.createTeacherRequest(req.user, req.body), 201));

// reviewing
exports.listForTeacher = asyncHandler(async (req, res) => ok(res, await service.listForTeacher(req.user.teacherId, req.query)));
exports.listForAdmin = asyncHandler(async (req, res) => ok(res, await service.listForAdmin(req.query)));
exports.review = asyncHandler(async (req, res) => ok(res, await service.review(req.user, req.params.id, req.body)));

// teacher announcements
exports.listAnnouncements = asyncHandler(async (req, res) => {
  ok(res, await notifications.listTeacherAnnouncements(req.user.id, req.query));
});
exports.createAnnouncement = asyncHandler(async (req, res) => {
  ok(res, await notifications.createTeacherAnnouncement(req.user, req.body), 201);
});
exports.removeAnnouncement = asyncHandler(async (req, res) => {
  await notifications.deleteTeacherAnnouncement(req.user.id, req.params.id);
  ok(res);
});
