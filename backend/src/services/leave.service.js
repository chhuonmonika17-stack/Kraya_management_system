// Leave requests ("permission"):
//   student -> the teachers of their class (any of them may answer; admin may too)
//   teacher -> the admin
// Requester ids always come from req.user. Teachers can only see/answer requests for classes
// they teach (checked through class_subjects).

const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { paginate, pageResult, todayISO, daysAgoISO } = require('../utils/query');

const { assertTeacherOfClass } = require('./access.service');
const { encryptText, readText, leaveContext } = require('../utils/messageCrypto');
const notifications = require('./notification.service');
const { notifySafely } = notifications;

const MAX_PAST_DAYS = 30; // a sick student may send the request after coming back
const MAX_FUTURE_DAYS = 180;
const MAX_LENGTH_DAYS = 60;

const TYPE_LABEL = { sick: 'Sick', family: 'Family matter', personal: 'Personal', other: 'Other' };

const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

function formatRange(start, end) {
  return start === end ? start : `${start} → ${end}`;
}

function checkDates({ start_date: start, end_date: end }) {
  if (start > end) throw new ApiError(400, 'The end date must be on or after the start date');
  if (start < daysAgoISO(MAX_PAST_DAYS)) {
    throw new ApiError(400, `The start date can be at most ${MAX_PAST_DAYS} days in the past`);
  }
  if (dayDiff(todayISO(), end) > MAX_FUTURE_DAYS) {
    throw new ApiError(400, `The end date can be at most ${MAX_FUTURE_DAYS} days ahead`);
  }
  if (dayDiff(start, end) + 1 > MAX_LENGTH_DAYS) {
    throw new ApiError(400, `One request can cover at most ${MAX_LENGTH_DAYS} days`);
  }
}

async function assertNoOverlap(userId, { start_date: start, end_date: end }) {
  const [[row]] = await pool.query(
    `SELECT id FROM leave_requests
      WHERE user_id = ? AND status IN ('pending','approved') AND start_date <= ? AND end_date >= ?
      LIMIT 1`,
    [userId, end, start],
  );
  if (row) throw new ApiError(409, 'You already have a pending or approved request for these dates');
}

async function insertRequest(userId, role, classId, data) {
  const [result] = await pool.query(
    `INSERT INTO leave_requests (user_id, requester_role, class_id, type, start_date, end_date, reason)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [userId, role, classId, data.type, data.start_date, data.end_date, encryptText(data.reason, leaveContext(userId, 'reason'))],
  );
  return getById(result.insertId);
}

// ---------- reading ----------

const SELECT_REQUEST = `
  SELECT lr.id, lr.user_id, lr.requester_role, lr.class_id, lr.type, lr.start_date, lr.end_date, lr.reason,
         lr.status, lr.review_note, lr.reviewed_at, lr.created_at,
         COALESCE(s.first_name, t.first_name) AS first_name,
         COALESCE(s.last_name, t.last_name) AS last_name,
         COALESCE(s.photo, t.photo) AS photo,
         s.student_code, c.name AS class_name,
         CASE WHEN ru.role = 'admin' THEN 'Admin'
              WHEN rt.id IS NOT NULL THEN CONCAT(rt.first_name, ' ', rt.last_name)
         END AS reviewer_name
    FROM leave_requests lr
    LEFT JOIN students s ON s.user_id = lr.user_id
    LEFT JOIN teachers t ON t.user_id = lr.user_id
    LEFT JOIN classes c  ON c.id = lr.class_id
    LEFT JOIN users ru   ON ru.id = lr.reviewed_by
    LEFT JOIN teachers rt ON rt.user_id = lr.reviewed_by`;

function toRequest({ user_id: userId, ...row }) {
  return {
    ...row,
    reason: readText(row.reason, leaveContext(userId, 'reason')),
    review_note: readText(row.review_note, leaveContext(userId, 'review_note')),
    days: dayDiff(row.start_date, row.end_date) + 1,
  };
}

async function getById(id) {
  const [[row]] = await pool.query(`${SELECT_REQUEST} WHERE lr.id = ?`, [id]);
  return row ? toRequest(row) : null;
}

/** Paginated list for a WHERE clause, plus how many are still pending under the same scope. */
async function listWhere(where, params, query) {
  const { limit, offset } = paginate(query);
  const statusFilter = query.status && query.status !== 'all' ? ' AND lr.status = ?' : '';
  const listParams = statusFilter ? [...params, query.status] : params;

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM leave_requests lr WHERE ${where}${statusFilter}`,
    listParams,
  );
  const [[{ pending }]] = await pool.query(
    `SELECT COUNT(*) AS pending FROM leave_requests lr WHERE ${where} AND lr.status = 'pending'`,
    params,
  );
  const [items] = await pool.query(
    `${SELECT_REQUEST} WHERE ${where}${statusFilter}
      ORDER BY (lr.status = 'pending') DESC, lr.created_at DESC, lr.id DESC
      LIMIT ? OFFSET ?`,
    [...listParams, limit, offset],
  );
  return { ...pageResult(items.map(toRequest), total, query), pending };
}

function listMine(userId, query) {
  return listWhere('lr.user_id = ?', [userId], query);
}

/** Student requests from the classes this teacher teaches. */
function listForTeacher(teacherId, query) {
  return listWhere(
    `lr.requester_role = 'student'
     AND lr.class_id IN (SELECT class_id FROM class_subjects WHERE teacher_id = ?)`,
    [teacherId],
    query,
  );
}

function listForAdmin(query) {
  if (query.role && query.role !== 'all') return listWhere('lr.requester_role = ?', [query.role], query);
  return listWhere('1 = 1', [], query);
}

// ---------- creating ----------

async function createStudentRequest(user, data) {
  if (!user.studentId) throw new ApiError(403, 'Only students can send this request');
  if (!user.classId) throw new ApiError(400, 'You are not in a class yet, so there is no teacher to ask');
  checkDates(data);
  await assertNoOverlap(user.id, data);

  const request = await insertRequest(user.id, 'student', user.classId, data);
  // Notifications are stored as plain text, so they never contain the reason or the note.

  const [teachers] = await pool.query(
    `SELECT DISTINCT t.user_id FROM class_subjects cs
       JOIN teachers t ON t.id = cs.teacher_id
       JOIN users u ON u.id = t.user_id
      WHERE cs.class_id = ? AND u.is_active = TRUE`,
    [user.classId],
  );
  await notifySafely(
    teachers.map((t) => t.user_id),
    {
      type: 'leave',
      title: `Permission request · ${request.first_name} ${request.last_name}`,
      message: `${TYPE_LABEL[data.type]} · ${formatRange(data.start_date, data.end_date)} (${request.class_name})`,
      link: '/teacher/leave',
    },
  );
  return request;
}

async function createTeacherRequest(user, data) {
  if (!user.teacherId) throw new ApiError(403, 'Only teachers can send this request');
  checkDates(data);
  await assertNoOverlap(user.id, data);

  const request = await insertRequest(user.id, 'teacher', null, data);

  const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin' AND is_active = TRUE");
  await notifySafely(
    admins.map((a) => a.id),
    {
      type: 'leave',
      title: `Leave request · ${request.first_name} ${request.last_name}`,
      message: `${TYPE_LABEL[data.type]} · ${formatRange(data.start_date, data.end_date)}`,
      link: '/admin/leave',
    },
  );

  let announced = 0;
  if (data.announce) {
    try {
      const result = await notifications.createTeacherAnnouncement(user, {
        title: `${request.first_name} ${request.last_name} will be absent`,
        message:
          data.announce_message ||
          `Your teacher ${request.first_name} ${request.last_name} can't come to school on ${formatRange(data.start_date, data.end_date)}.`,
        class_id: null,
      });
      announced = result.recipients;
    } catch (error) {
      // The leave request is already saved; a teacher with no classes simply has no one to tell.
      if (!(error instanceof ApiError)) console.error('Failed to announce teacher absence:', error.message);
    }
  }
  return { ...request, announced };
}

// ---------- answering ----------

async function cancel(userId, id) {
  const [result] = await pool.query(
    "UPDATE leave_requests SET status = 'cancelled' WHERE id = ? AND user_id = ? AND status = 'pending'",
    [id, userId],
  );
  if (result.affectedRows === 0) throw new ApiError(404, 'No pending request found to cancel');
  return getById(id);
}

/** reviewer = req.user. Teachers may answer only student requests from classes they teach. */
async function review(reviewer, id, { status, note }) {
  const [[request]] = await pool.query(
    'SELECT id, user_id, requester_role, class_id, status, start_date, end_date FROM leave_requests WHERE id = ?',
    [id],
  );
  if (!request) throw new ApiError(404, 'Request not found');

  if (reviewer.role === 'teacher') {
    if (request.requester_role !== 'student' || !request.class_id) {
      throw new ApiError(403, 'You can only answer requests from your students');
    }
    await assertTeacherOfClass(reviewer.teacherId, request.class_id);
  }
  if (request.status !== 'pending') throw new ApiError(409, `This request was already ${request.status}`);

  // status = 'pending' in the WHERE: if two teachers answer at the same moment, only one wins.
  const [result] = await pool.query(
    `UPDATE leave_requests SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = NOW()
      WHERE id = ? AND status = 'pending'`,
    [status, note && encryptText(note, leaveContext(request.user_id, 'review_note')), reviewer.id, id],
  );
  if (result.affectedRows === 0) throw new ApiError(409, 'Someone else already answered this request');

  const updated = await getById(id);
  await notifySafely([request.user_id], {
    type: 'leave',
    title: status === 'approved' ? 'Your request was approved' : 'Your request was not approved',
    message: `${formatRange(request.start_date, request.end_date)} · answered by ${updated.reviewer_name}${note ? ' (with a note)' : ''}`,
    link: request.requester_role === 'student' ? '/student/leave' : '/teacher/leave',
  });
  return updated;
}

module.exports = {
  listMine,
  listForTeacher,
  listForAdmin,
  createStudentRequest,
  createTeacherRequest,
  cancel,
  review,
};
