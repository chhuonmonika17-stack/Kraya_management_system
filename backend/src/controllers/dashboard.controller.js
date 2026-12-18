const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/report.service');

exports.admin = asyncHandler(async (req, res) => ok(res, await service.adminDashboard()));
exports.teacher = asyncHandler(async (req, res) => ok(res, await service.teacherDashboard(req.user.teacherId)));
exports.student = asyncHandler(async (req, res) => ok(res, await service.studentDashboard(req.user)));

exports.adminReports = asyncHandler(async (req, res) => ok(res, await service.adminReports(req.query)));
exports.teacherReports = asyncHandler(async (req, res) => {
  ok(res, await service.teacherReports(req.user.teacherId, req.query));
});
