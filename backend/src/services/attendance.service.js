const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { todayISO, percent } = require('../utils/query');
const { assertTeacherOfClass, assertStudentsInClass } = require('./access.service');
const { notifySafely } = require('./notification.service');

async function getClassAttendance(classId, date) {
  const [rows] = await pool.query(
    `SELECT s.id AS student_id, s.student_code, s.first_name, s.last_name, s.photo,
            a.status, a.note, (a.qr_session_id IS NOT NULL) AS via_qr,
            EXISTS (SELECT 1 FROM leave_requests lr
                     WHERE lr.user_id = s.user_id AND lr.status = 'approved'
                       AND ? BETWEEN lr.start_date AND lr.end_date) AS on_leave
       FROM students s
       LEFT JOIN attendance a ON a.student_id = s.id AND a.class_id = ? AND a.date = ?
      WHERE s.class_id = ?
      ORDER BY s.first_name, s.last_name`,
    [date, classId, date, classId],
  );
  return rows.map((r) => ({ ...r, via_qr: Boolean(r.via_qr), on_leave: Boolean(r.on_leave) }));
}

async function teacherGetAttendance(teacherId, { class_id: classId, date }) {
  await assertTeacherOfClass(teacherId, classId);
  return {
    class_id: classId,
    date,
    editable: date === todayISO(),
    students: await getClassAttendance(classId, date),
  };
}

/** Bulk save (insert or update) one class's attendance for today. */
async function teacherSaveAttendance(user, { class_id: classId, date, records }) {
  if (date !== todayISO()) {
    throw new ApiError(400, "Only today's attendance can be taken or edited");
  }
  await assertTeacherOfClass(user.teacherId, classId);

  const studentIds = records.map((r) => r.student_id);

  const newlyAbsentUserIds = await pool.withTransaction(async (conn) => {
    await assertStudentsInClass(conn, classId, studentIds);

    const [previous] = await conn.query(
      'SELECT student_id, status FROM attendance WHERE class_id = ? AND date = ? AND student_id IN (?) FOR UPDATE',
      [classId, date, studentIds],
    );
    const before = new Map(previous.map((p) => [p.student_id, p.status]));

    await conn.query(
      `INSERT INTO attendance (student_id, class_id, date, status, note, marked_by) VALUES ?
       ON DUPLICATE KEY UPDATE status = VALUES(status), note = VALUES(note), marked_by = VALUES(marked_by)`,
      [records.map((r) => [r.student_id, classId, date, r.status, r.note, user.id])],
    );

    // Only notify students who just became absent (not every time the teacher re-saves).
    const absentIds = records
      .filter((r) => r.status === 'absent' && before.get(r.student_id) !== 'absent')
      .map((r) => r.student_id);
    if (absentIds.length === 0) return [];

    const [users] = await conn.query('SELECT user_id FROM students WHERE id IN (?)', [absentIds]);
    return users.map((u) => u.user_id);
  });

  await notifySafely(newlyAbsentUserIds, {
    type: 'attendance',
    title: 'Marked absent',
    message: `You were marked absent on ${date}. Contact your teacher if this is a mistake.`,
    link: '/student/attendance',
  });

  return teacherGetAttendance(user.teacherId, { class_id: classId, date });
}

/** A student's own attendance history plus totals. */
async function getStudentAttendance(studentId) {
  const [history] = await pool.query(
    `SELECT a.id, a.date, a.status, a.note, c.name AS class_name
       FROM attendance a JOIN classes c ON c.id = a.class_id
      WHERE a.student_id = ?
      ORDER BY a.date DESC`,
    [studentId],
  );

  const [[totals]] = await pool.query(
    `SELECT COUNT(*) AS total,
            COALESCE(SUM(status = 'present'), 0) AS present,
            COALESCE(SUM(status = 'late'), 0) AS late,
            COALESCE(SUM(status = 'absent'), 0) AS absent
       FROM attendance WHERE student_id = ?`,
    [studentId],
  );

  return {
    summary: {
      ...totals,
      // Late still counts as attending.
      percentage: percent(totals.present + totals.late, totals.total),
    },
    history,
  };
}

module.exports = { teacherGetAttendance, teacherSaveAttendance, getStudentAttendance };
