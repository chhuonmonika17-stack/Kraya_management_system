const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/notification.service');

exports.list = asyncHandler(async (req, res) => ok(res, await service.listAnnouncements(req.query)));
exports.create = asyncHandler(async (req, res) => ok(res, await service.createAnnouncement(req.user.id, req.body), 201));
exports.remove = asyncHandler(async (req, res) => {
  await service.deleteAnnouncement(req.params.id);
  ok(res);
});
