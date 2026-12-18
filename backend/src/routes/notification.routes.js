const express = require('express');
const { auth } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam, listQuery } = require('../validators/common');
const ctrl = require('../controllers/notification.controller');

const router = express.Router();
router.use(auth);

router.get('/', validate(listQuery, 'query'), ctrl.list);
router.get('/unread-count', ctrl.unreadCount);
router.patch('/read-all', ctrl.markAllRead);
router.patch('/:id/read', validate(idParam, 'params'), ctrl.markRead);

module.exports = router;
