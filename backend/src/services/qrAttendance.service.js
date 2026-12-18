// QR check-in. A teacher opens a short session for one class (today only). The QR code holds
// a code that rotates every CODE_WINDOW_MS, derived with HMAC from a per-session secret that
// never leaves the server. A photo of the code forwarded to a friend stops working within ~1 minute.
// Students scan it; the student id always comes from req.user, never from the QR or the body.

const crypto = require('crypto');
const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { todayISO } = require('../utils/query');
const { assertTeacherOfClass } = require('./access.service');
const { emitToUser } = require('../sockets/emitter');

const CODE_WINDOW_MS = 30 * 1000;

const windowNow = () => Math.floor(Date.now() / CODE_WINDOW_MS);

function codeFor(session, window) {
  return crypto.createHmac('sha256', session.secret).update(`${session.id}:${window}`).digest('base64url').slice(0, 16);
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Loads a session with live timing computed by MySQL (avoids server/DB clock differences). */
async function findSession(sessionId, conn = pool) {
  const [[row]] = await conn.query(
    `SELECT s.*, c.name AS class_name,
            TIMESTAMPDIFF(SECOND, NOW(), s.expires_at) AS seconds_left,
            TIMESTAMPDIFF(SECOND, s.started_at, NOW()) AS seconds_elapsed
       FROM attendance_sessions s JOIN classes c ON c.id = s.class_id
      WHERE s.id = ?`,
    [sessionId],
  );
  return row || null;
}

const isActive = (s) => !s.closed_at && s.seconds_left > 0 && s.date === todayISO();

/** What the teacher's screen shows: current code, timers and who has scanned. */
async function sessionView(session) {
  const [scanned] = await pool.query(
    `SELECT a.student_id, a.status, a.created_at AS scanned_at,
            st.first_name, st.last_name, st.student_code, st.photo
       FROM attendance a JOIN students st ON st.id = a.student_id
      WHERE a.qr_session_id = ?
      ORDER BY a.created_at DESC, a.id DESC`,
    [session.id],
  );
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM students WHERE class_id = ?', [session.class_id]);

  const active = isActive(session);
  const window = windowNow();
  return {
    id: session.id,
    class_id: session.class_id,
    class_name: session.class_name,
    date: session.date,
    late_after_minutes: session.late_after_minutes,
    active,
    seconds_left: active ? session.seconds_left : 0,
    code: active ? codeFor(session, window) : null,
    code_refresh_in: active ? Math.ceil(((window + 1) * CODE_WINDOW_MS - Date.now()) / 1000) : null,
    total_students: total,
    scanned,
  };
}

async function assertTeacherSession(teacherId, sessionId) {
  const session = await findSession(sessionId);
  if (!session) throw new ApiError(404, 'Check-in session not found');
  await assertTeacherOfClass(teacherId, session.class_id);
  return session;
}

/** Opens a new session for today. Any open session for the same class today is closed first. */
async function openSession(user, { class_id: classId, minutes, late_after_minutes: lateAfter }) {
  await assertTeacherOfClass(user.teacherId, classId);
  const date = todayISO();
  const secret = crypto.randomBytes(32).toString('hex');

  const id = await pool.withTransaction(async (conn) => {
    await conn.query(
      'UPDATE attendance_sessions SET closed_at = NOW() WHERE class_id = ? AND date = ? AND closed_at IS NULL',
      [classId, date],
    );
    const [result] = await conn.query(
      `INSERT INTO attendance_sessions (class_id, created_by, date, secret, late_after_minutes, started_at, expires_at)
       VALUES (?, ?, ?, ?, ?, NOW(), NOW() + INTERVAL ? MINUTE)`,
      [classId, user.id, date, secret, lateAfter ?? null, minutes],
    );
    return result.insertId;
  });

  return sessionView(await findSession(id));
}

async function getSession(teacherId, sessionId) {
  return sessionView(await assertTeacherSession(teacherId, sessionId));
}

async function closeSession(teacherId, sessionId) {
  await assertTeacherSession(teacherId, sessionId);
  await pool.query('UPDATE attendance_sessions SET closed_at = NOW() WHERE id = ? AND closed_at IS NULL', [sessionId]);
  return sessionView(await findSession(sessionId));
}

/**
 * A student checks in. Rules:
 *  - session exists, is today's, not closed or expired
 *  - code matches the current or previous 30-second window
 *  - the student belongs to the session's class
 *  - an existing attendance mark (e.g. made by the teacher) is never overwritten
 */
async function scan(user, { session_id: sessionId, code }) {
  const invalid = new ApiError(400, 'This QR code is not valid. Scan the code on your teacher’s screen again.');

  const result = await pool.withTransaction(async (conn) => {
    const session = await findSession(sessionId, conn);
    if (!session) throw invalid;

    const window = windowNow();
    if (!safeEqual(code, codeFor(session, window)) && !safeEqual(code, codeFor(session, window - 1))) throw invalid;
    if (!isActive(session)) throw new ApiError(400, 'This check-in has ended. Ask your teacher to open a new one.');
    if (user.classId !== session.class_id) throw new ApiError(403, 'This check-in is for another class');

    const [[existing]] = await conn.query(
      'SELECT status FROM attendance WHERE student_id = ? AND class_id = ? AND date = ? FOR UPDATE',
      [user.studentId, session.class_id, session.date],
    );
    const base = { class_name: session.class_name, date: session.date };
    if (existing) return { ...base, status: existing.status, already: true, session };

    const late = session.late_after_minutes !== null && session.seconds_elapsed > session.late_after_minutes * 60;
    const status = late ? 'late' : 'present';
    await conn.query(
      `INSERT INTO attendance (student_id, class_id, date, status, note, marked_by, qr_session_id)
       VALUES (?, ?, ?, ?, 'QR check-in', NULL, ?)`,
      [user.studentId, session.class_id, session.date, status, session.id],
    );
    return { ...base, status, already: false, session };
  });

  const { session, ...response } = result;
  if (!response.already) {
    // Live update for the teacher's QR screen.
    emitToUser(session.created_by, 'attendance:scan', { session_id: session.id, student_id: user.studentId, status: response.status });
  }
  return response;
}

module.exports = { openSession, getSession, closeSession, scan };
