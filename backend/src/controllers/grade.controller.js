const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/grade.service');

exports.get = asyncHandler(async (req, res) => ok(res, await service.teacherGetGrades(req.user.teacherId, req.query)));
exports.save = asyncHandler(async (req, res) => ok(res, await service.teacherSaveGrades(req.user, req.body)));
