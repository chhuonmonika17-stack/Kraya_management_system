const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/attendance.service');
const qr = require('../services/qrAttendance.service');

exports.get = asyncHandler(async (req, res) => ok(res, await service.teacherGetAttendance(req.user.teacherId, req.query)));
exports.save = asyncHandler(async (req, res) => ok(res, await service.teacherSaveAttendance(req.user, req.body)));

// QR check-in (teacher side)
exports.qrOpen = asyncHandler(async (req, res) => ok(res, await qr.openSession(req.user, req.body), 201));
exports.qrGet = asyncHandler(async (req, res) => ok(res, await qr.getSession(req.user.teacherId, req.params.id)));
exports.qrClose = asyncHandler(async (req, res) => ok(res, await qr.closeSession(req.user.teacherId, req.params.id)));
// QR check-in (student side) — the student comes from req.user only
exports.qrScan = asyncHandler(async (req, res) => ok(res, await qr.scan(req.user, req.body)));
