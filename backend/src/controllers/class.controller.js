const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/class.service');

exports.list = asyncHandler(async (req, res) => ok(res, await service.listClasses(req.query)));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getClass(req.params.id)));
exports.create = asyncHandler(async (req, res) => ok(res, await service.createClass(req.body), 201));
exports.update = asyncHandler(async (req, res) => ok(res, await service.updateClass(req.params.id, req.body)));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteClass(req.params.id);
  ok(res);
});

exports.listAssignments = asyncHandler(async (req, res) => ok(res, await service.listAssignments(req.query)));
exports.createAssignment = asyncHandler(async (req, res) => ok(res, await service.upsertAssignment(req.body), 201));
exports.updateAssignment = asyncHandler(async (req, res) => {
  ok(res, await service.setAssignmentTeacher(req.params.id, req.body.teacher_id));
});
exports.deleteAssignment = asyncHandler(async (req, res) => {
  await service.deleteAssignment(req.params.id);
  ok(res);
});
