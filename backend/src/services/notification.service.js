const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { paginate, pageResult } = require('../utils/query');
const { emitToUser } = require('../sockets/emitter');
const { assertTeacherOfClass } = require('./access.service');

const CHUNK_SIZE = 500;

/**
 * Saves one notification per user (so offline users see it later), then pushes it live
 * to anyone who is connected.
 */
async function notifyMany(userIds, { type, title, message, link = null }) {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return 0;

  for (let i = 0; i < unique.length; i += CHUNK_SIZE) {
    const chunk = unique.slice(i, i + CHUNK_SIZE);
    await pool.query('INSERT INTO notifications (user_id, type, title, message, link) VALUES ?', [
      chunk.map((userId) => [userId, type, title, message.slice(0, 500), link]),
    ]);
  }

  const payload = { type, title, message, link, created_at: new Date().toISOString() };
  unique.forEach((userId) => emitToUser(userId, 'notification', payload));
  return unique.length;
}

function notify(userId, payload) {
  return notifyMany([userId], payload);
}

/** Never throws: a failed notification must not undo a saved grade or attendance. */
async function notifySafely(userIds, payload) {
  try {
    await notifyMany(userIds, payload);
  } catch (error) {
    console.error('Failed to send notifications:', error.message);
  }
}

// ---------- the current user's own notifications ----------

async function listMine(userId, query) {
  const { limit, offset } = paginate(query);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM notifications WHERE user_id = ?', [userId]);
  const [items] = await pool.query(
    `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
      LIMIT ? OFFSET ?`,
    [userId, limit, offset],
  );
  return pageResult(
    items.map((n) => ({ ...n, is_read: Boolean(n.is_read) })),
    total,
    query,
  );
}

async function unreadCount(userId) {
  const [[{ count }]] = await pool.query(
    'SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = FALSE',
    [userId],
  );
  return count;
}

async function markRead(userId, notificationId) {
  // user_id in the WHERE clause = a user can only touch their own notifications.
  const [result] = await pool.query('UPDATE notifications SET is_read = TRUE WHERE id = ? AND user_id = ?', [
    notificationId,
    userId,
  ]);
  if (result.affectedRows === 0) throw new ApiError(404, 'Notification not found');
}

async function markAllRead(userId) {
  await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ? AND is_read = FALSE', [userId]);
}

// ---------- announcements (admin) ----------

async function resolveAnnouncementTargets({ target_role: role, target_class_id: classId }) {
  const queries = [];

  if (role === 'all' || role === 'student') {
    queries.push(
      pool.query(
        `SELECT s.user_id FROM students s JOIN users u ON u.id = s.user_id
          WHERE u.is_active = TRUE ${classId ? 'AND s.class_id = ?' : ''}`,
        classId ? [classId] : [],
      ),
    );
  }
  if (role === 'all' || role === 'teacher') {
    queries.push(
      pool.query(
        classId
          ? `SELECT DISTINCT t.user_id FROM teachers t
               JOIN users u ON u.id = t.user_id
               JOIN class_subjects cs ON cs.teacher_id = t.id
              WHERE u.is_active = TRUE AND cs.class_id = ?`
          : 'SELECT t.user_id FROM teachers t JOIN users u ON u.id = t.user_id WHERE u.is_active = TRUE',
        classId ? [classId] : [],
      ),
    );
  }

  const results = await Promise.all(queries);
  return results.flatMap(([rows]) => rows.map((r) => r.user_id));
}

async function createAnnouncement(adminUserId, data) {
  if (data.target_class_id) {
    const [[cls]] = await pool.query('SELECT id FROM classes WHERE id = ?', [data.target_class_id]);
    if (!cls) throw new ApiError(400, 'Selected class does not exist');
  }

  const [result] = await pool.query(
    `INSERT INTO announcements (created_by, title, message, target_role, target_class_id)
     VALUES (?, ?, ?, ?, ?)`,
    [adminUserId, data.title, data.message, data.target_role, data.target_class_id],
  );

  const recipients = await resolveAnnouncementTargets(data);
  await notifyMany(recipients, {
    type: 'announcement',
    title: data.title,
    message: data.message,
    link: null,
  });

  return { id: result.insertId, ...data, recipients: recipients.length };
}

async function listAnnouncements(query) {
  const { limit, offset } = paginate(query);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM announcements');
  const [items] = await pool.query(
    `SELECT a.id, a.title, a.message, a.target_role, a.target_class_id, a.created_at,
            c.name AS class_name, u.email AS created_by_email, u.role AS created_by_role,
            CONCAT(t.first_name, ' ', t.last_name) AS created_by_name
       FROM announcements a
       LEFT JOIN classes c ON c.id = a.target_class_id
       LEFT JOIN users u ON u.id = a.created_by
       LEFT JOIN teachers t ON t.user_id = a.created_by
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ? OFFSET ?`,
    [limit, offset],
  );
  return pageResult(items, total, query);
}

async function deleteAnnouncement(id) {
  const [result] = await pool.query('DELETE FROM announcements WHERE id = ?', [id]);
  if (result.affectedRows === 0) throw new ApiError(404, 'Announcement not found');
}

// ---------- announcements (teacher -> students of their own classes) ----------

/**
 * class_id = one class the teacher teaches, or null for all of them. One announcement row is
 * stored per class so the admin history shows exactly who received it.
 */
async function createTeacherAnnouncement(user, { title, message, class_id: classId }) {
  let classIds;
  if (classId) {
    await assertTeacherOfClass(user.teacherId, classId);
    classIds = [classId];
  } else {
    const [rows] = await pool.query('SELECT DISTINCT class_id FROM class_subjects WHERE teacher_id = ?', [
      user.teacherId,
    ]);
    classIds = rows.map((r) => r.class_id);
  }
  if (classIds.length === 0) throw new ApiError(400, 'You are not assigned to any class yet');

  await pool.query(
    'INSERT INTO announcements (created_by, title, message, target_role, target_class_id) VALUES ?',
    [classIds.map((id) => [user.id, title, message, 'student', id])],
  );

  const [students] = await pool.query(
    `SELECT s.user_id FROM students s JOIN users u ON u.id = s.user_id
      WHERE u.is_active = TRUE AND s.class_id IN (?)`,
    [classIds],
  );
  const recipients = await notifyMany(
    students.map((s) => s.user_id),
    { type: 'announcement', title, message, link: null },
  );
  return { title, message, classes: classIds.length, recipients };
}

async function listTeacherAnnouncements(userId, query) {
  const { limit, offset } = paginate(query);
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM announcements WHERE created_by = ?', [userId]);
  const [items] = await pool.query(
    `SELECT a.id, a.title, a.message, a.target_class_id, a.created_at, c.name AS class_name
       FROM announcements a
       LEFT JOIN classes c ON c.id = a.target_class_id
      WHERE a.created_by = ?
      ORDER BY a.created_at DESC, a.id DESC
      LIMIT ? OFFSET ?`,
    [userId, limit, offset],
  );
  return pageResult(items, total, query);
}

async function deleteTeacherAnnouncement(userId, id) {
  const [result] = await pool.query('DELETE FROM announcements WHERE id = ? AND created_by = ?', [id, userId]);
  if (result.affectedRows === 0) throw new ApiError(404, 'Announcement not found');
}

module.exports = {
  notify,
  createTeacherAnnouncement,
  listTeacherAnnouncements,
  deleteTeacherAnnouncement,
  notifyMany,
  notifySafely,
  listMine,
  unreadCount,
  markRead,
  markAllRead,
  createAnnouncement,
  listAnnouncements,
  deleteAnnouncement,
};
