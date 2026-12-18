// One-to-one chat. Who may message whom (school-safety rules):
//   admin   <-> anyone
//   teacher <-> admins, other teachers, students in classes they teach
//   student <-> admins, teachers who teach their class   (no student-to-student chat)
// The rule is re-checked on EVERY message, so removing a teacher from a class
// immediately stops new messages (old history stays readable).

const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { likeTerm } = require('../utils/query');
const { emitToUser, isOnline } = require('../sockets/emitter');
const { encryptBody, readBody } = require('../utils/messageCrypto');

const PAGE_SIZE = 30;

// "u" is the other person. Their display name comes from their teacher/student profile.
const PERSON_JOINS = `
  LEFT JOIN teachers t ON t.user_id = u.id
  LEFT JOIN students s ON s.user_id = u.id
  LEFT JOIN classes c ON c.id = s.class_id`;

const PERSON_COLUMNS = `
  u.id AS person_id, u.role AS person_role,
  COALESCE(t.first_name, s.first_name, 'Admin') AS person_first_name,
  COALESCE(t.last_name, s.last_name, '') AS person_last_name,
  COALESCE(t.photo, s.photo) AS person_photo,
  c.name AS person_class_name`;

function toPerson(row) {
  return {
    id: row.person_id,
    role: row.person_role,
    first_name: row.person_first_name,
    last_name: row.person_last_name,
    photo: row.person_photo,
    class_name: row.person_class_name,
    online: isOnline(row.person_id),
  };
}

/** SQL condition (+ params) describing who `me` is allowed to message. */
function contactRule(me) {
  if (me.role === 'admin') return { sql: 'TRUE', params: [] };
  if (me.role === 'teacher') {
    return {
      sql: `(u.role IN ('admin', 'teacher')
             OR (u.role = 'student' AND s.class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)))`,
      params: [me.teacherId],
    };
  }
  return {
    sql: `(u.role = 'admin'
           OR (u.role = 'teacher' AND t.id IN (SELECT teacher_id FROM class_subjects WHERE class_id = ?)))`,
    params: [me.classId],
  };
}

async function listContacts(me, search = '') {
  const rule = contactRule(me);
  const params = [me.id, ...rule.params];
  let searchSql = '';
  if (search) {
    const term = likeTerm(search);
    searchSql = `AND (CONCAT(COALESCE(t.first_name, s.first_name, ''), ' ', COALESCE(t.last_name, s.last_name, '')) LIKE ?
                      OR u.email LIKE ? OR c.name LIKE ?)`;
    params.push(term, term, term);
  }

  const [rows] = await pool.query(
    `SELECT ${PERSON_COLUMNS}
       FROM users u ${PERSON_JOINS}
      WHERE u.is_active = TRUE AND u.id <> ? AND ${rule.sql} ${searchSql}
      ORDER BY FIELD(u.role, 'admin', 'teacher', 'student'), person_first_name, person_last_name
      LIMIT 50`,
    params,
  );
  return rows.map(toPerson);
}

async function assertCanMessage(me, otherUserId) {
  const rule = contactRule(me);
  const [[row]] = await pool.query(
    `SELECT u.id FROM users u ${PERSON_JOINS}
      WHERE u.id = ? AND u.id <> ? AND u.is_active = TRUE AND ${rule.sql}`,
    [otherUserId, me.id, ...rule.params],
  );
  if (!row) throw new ApiError(403, 'You cannot send messages to this person');
}

/** A conversation the user takes part in. Anyone else gets 404 (we don't reveal it exists). */
async function getMyConversation(userId, conversationId) {
  const [[row]] = await pool.query(
    `SELECT id, IF(user_a_id = ?, user_b_id, user_a_id) AS other_user_id
       FROM conversations
      WHERE id = ? AND (user_a_id = ? OR user_b_id = ?)`,
    [userId, conversationId, userId, userId],
  );
  if (!row) throw new ApiError(404, 'Conversation not found');
  return row;
}

/** All my conversations with the other person, last message and my unread count. */
async function listConversations(userId, conversationId = null) {
  const [rows] = await pool.query(
    `SELECT cv.id, cv.last_message_at, cv.created_at, ${PERSON_COLUMNS},
            lm.body AS last_body, lm.sender_id AS last_sender_id,
            (SELECT COUNT(*) FROM messages m
              WHERE m.conversation_id = cv.id AND m.sender_id <> ? AND m.read_at IS NULL) AS unread
       FROM conversations cv
       JOIN users u ON u.id = IF(cv.user_a_id = ?, cv.user_b_id, cv.user_a_id)
       ${PERSON_JOINS}
       LEFT JOIN messages lm ON lm.id = (SELECT MAX(id) FROM messages WHERE conversation_id = cv.id)
      WHERE (cv.user_a_id = ? OR cv.user_b_id = ?) ${conversationId ? 'AND cv.id = ?' : ''}
      ORDER BY COALESCE(cv.last_message_at, cv.created_at) DESC, cv.id DESC`,
    [userId, userId, userId, userId, ...(conversationId ? [conversationId] : [])],
  );

  return rows.map((r) => ({
    id: r.id,
    last_message_at: r.last_message_at,
    created_at: r.created_at,
    last_body: r.last_body && readBody({ conversation_id: r.id, sender_id: r.last_sender_id, body: r.last_body }),
    last_sender_id: r.last_sender_id,
    unread: r.unread,
    other: toPerson(r),
  }));
}

async function getConversationSummary(userId, conversationId) {
  const [summary] = await listConversations(userId, conversationId);
  if (!summary) throw new ApiError(404, 'Conversation not found');
  return summary;
}

/** Opens (or reuses) the conversation between me and another user. */
async function startConversation(me, otherUserId) {
  await assertCanMessage(me, otherUserId);
  const [a, b] = me.id < otherUserId ? [me.id, otherUserId] : [otherUserId, me.id];
  const [result] = await pool.query(
    `INSERT INTO conversations (user_a_id, user_b_id) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
    [a, b],
  );
  return getConversationSummary(me.id, result.insertId);
}

/** Messages, newest page first; pass `before` (a message id) to load older ones. */
async function listMessages(userId, conversationId, { before, limit = PAGE_SIZE } = {}) {
  await getMyConversation(userId, conversationId);
  const [rows] = await pool.query(
    `SELECT id, conversation_id, sender_id, body, read_at, created_at
       FROM messages
      WHERE conversation_id = ? ${before ? 'AND id < ?' : ''}
      ORDER BY id DESC
      LIMIT ?`,
    [conversationId, ...(before ? [before] : []), limit + 1],
  );
  const hasMore = rows.length > limit;
  const messages = rows.slice(0, limit).reverse().map((m) => ({ ...m, body: readBody(m) }));
  return { messages, has_more: hasMore };
}

/** Saves a message and pushes it live to both people (all their open tabs). */
async function sendMessage(me, conversationId, body) {
  const conversation = await getMyConversation(me.id, conversationId);
  await assertCanMessage(me, conversation.other_user_id);

  const message = await pool.withTransaction(async (conn) => {
    const [result] = await conn.query('INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)', [
      conversationId,
      me.id,
      encryptBody({ conversation_id: conversationId, sender_id: me.id, body }),
    ]);
    await conn.query('UPDATE conversations SET last_message_at = NOW() WHERE id = ?', [conversationId]);
    const [[row]] = await conn.query(
      'SELECT id, conversation_id, sender_id, body, read_at, created_at FROM messages WHERE id = ?',
      [result.insertId],
    );
    return { ...row, body };
  });

  emitToUser(conversation.other_user_id, 'chat:message', message);
  emitToUser(me.id, 'chat:message', message);
  return message;
}

/** Marks the other person's messages as read and tells them (read receipts). */
async function markRead(userId, conversationId) {
  const conversation = await getMyConversation(userId, conversationId);
  const [result] = await pool.query(
    `UPDATE messages SET read_at = NOW()
      WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL`,
    [conversationId, userId],
  );
  if (result.affectedRows > 0) {
    emitToUser(conversation.other_user_id, 'chat:read', { conversation_id: conversationId, reader_id: userId });
    emitToUser(userId, 'chat:read', { conversation_id: conversationId, reader_id: userId });
  }
  return result.affectedRows;
}

async function unreadTotal(userId) {
  const [[{ count }]] = await pool.query(
    `SELECT COUNT(*) AS count
       FROM messages m JOIN conversations cv ON cv.id = m.conversation_id
      WHERE (cv.user_a_id = ? OR cv.user_b_id = ?) AND m.sender_id <> ? AND m.read_at IS NULL`,
    [userId, userId, userId],
  );
  return count;
}

/** Ids of everyone I have a conversation with (to tell them when I go online/offline). */
async function conversationPartnerIds(userId) {
  const [rows] = await pool.query(
    'SELECT IF(user_a_id = ?, user_b_id, user_a_id) AS id FROM conversations WHERE user_a_id = ? OR user_b_id = ?',
    [userId, userId, userId],
  );
  return rows.map((r) => r.id);
}

module.exports = {
  listContacts,
  getMyConversation,
  listConversations,
  getConversationSummary,
  startConversation,
  listMessages,
  sendMessage,
  markRead,
  unreadTotal,
  conversationPartnerIds,
};
