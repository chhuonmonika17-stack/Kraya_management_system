const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/notification.service');

exports.list = asyncHandler(async (req, res) => ok(res, await service.listMine(req.user.id, req.query)));
exports.unreadCount = asyncHandler(async (req, res) => ok(res, { count: await service.unreadCount(req.user.id) }));
exports.markRead = asyncHandler(async (req, res) => {
  await service.markRead(req.user.id, req.params.id);
  ok(res);
});
exports.markAllRead = asyncHandler(async (req, res) => {
  await service.markAllRead(req.user.id);
  ok(res);
});
