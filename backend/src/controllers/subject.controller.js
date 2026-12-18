const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/subject.service');

exports.list = asyncHandler(async (req, res) => ok(res, await service.listSubjects(req.query)));
exports.get = asyncHandler(async (req, res) => ok(res, await service.getSubject(req.params.id)));
exports.create = asyncHandler(async (req, res) => ok(res, await service.createSubject(req.body), 201));
exports.update = asyncHandler(async (req, res) => ok(res, await service.updateSubject(req.params.id, req.body)));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteSubject(req.params.id);
  ok(res);
});
