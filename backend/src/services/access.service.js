// Ownership checks for teachers (prevents IDOR: a teacher changing an id in the URL or body
// to reach a class they don't teach). Every teacher service calls these before doing anything.

const pool = require('../config/db');
const ApiError = require('../utils/ApiError');

async function assertTeacherOfClass(teacherId, classId) {
  const [[row]] = await pool.query('SELECT 1 AS ok FROM class_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1', [
    teacherId,
    classId,
  ]);
  if (!row) throw new ApiError(403, 'You are not assigned to this class');
}

/** Returns the class_subject only if this teacher teaches it. */
async function getTeacherClassSubject(teacherId, classSubjectId) {
  const [[row]] = await pool.query(
    `SELECT cs.id, cs.class_id, cs.subject_id, c.name AS class_name, s.code AS subject_code, s.name AS subject_name
       FROM class_subjects cs
       JOIN classes c ON c.id = cs.class_id
       JOIN subjects s ON s.id = cs.subject_id
      WHERE cs.id = ? AND cs.teacher_id = ?`,
    [classSubjectId, teacherId],
  );
  if (!row) throw new ApiError(403, 'You do not teach this class subject');
  return row;
}

/** Every student id in the request must really be in that class. */
async function assertStudentsInClass(conn, classId, studentIds) {
  const unique = [...new Set(studentIds)];
  const [rows] = await conn.query('SELECT id FROM students WHERE class_id = ? AND id IN (?)', [classId, unique]);
  if (rows.length !== unique.length) {
    throw new ApiError(400, 'One or more students do not belong to this class');
  }
}

module.exports = { assertTeacherOfClass, getTeacherClassSubject, assertStudentsInClass };
