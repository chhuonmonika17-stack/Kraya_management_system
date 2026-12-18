const express = require('express');
const { auth } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const v = require('../validators/chat.validator');
const ctrl = require('../controllers/chat.controller');

const router = express.Router();
router.use(auth, authorize('admin', 'teacher', 'student'));

const byId = validate(idParam, 'params');

router.get('/contacts', validate(v.contactQuery, 'query'), ctrl.contacts);
router.get('/unread-count', ctrl.unreadCount);
router.get('/conversations', ctrl.conversations);
router.post('/conversations', validate(v.startConversation), ctrl.start);
router.get('/conversations/:id/messages', byId, validate(v.messagesQuery, 'query'), ctrl.messages);
// Sending normally happens over Socket.IO ("chat:send"); this REST route is a fallback.
router.post('/conversations/:id/messages', byId, validate(v.sendMessage), ctrl.send);
router.patch('/conversations/:id/read', byId, ctrl.markRead);

module.exports = router;
