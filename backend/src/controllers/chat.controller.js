const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const service = require('../services/chat.service');

exports.contacts = asyncHandler(async (req, res) => ok(res, await service.listContacts(req.user, req.query.search)));
exports.conversations = asyncHandler(async (req, res) => ok(res, await service.listConversations(req.user.id)));
exports.start = asyncHandler(async (req, res) => ok(res, await service.startConversation(req.user, req.body.user_id), 201));
exports.messages = asyncHandler(async (req, res) => {
  ok(res, await service.listMessages(req.user.id, req.params.id, req.query));
});
exports.send = asyncHandler(async (req, res) => {
  ok(res, await service.sendMessage(req.user, req.params.id, req.body.body), 201);
});
exports.markRead = asyncHandler(async (req, res) => {
  ok(res, { marked: await service.markRead(req.user.id, req.params.id) });
});
exports.unreadCount = asyncHandler(async (req, res) => ok(res, { count: await service.unreadTotal(req.user.id) }));
