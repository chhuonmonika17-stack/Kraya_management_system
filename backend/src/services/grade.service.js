const pool = require('../config/db');
const { getTeacherClassSubject, assertStudentsInClass } = require('./access.service');
const { notifySafely } = require('./notification.service');

const EXAM_LABELS = { midterm: 'Midterm', final: 'Final exam', assignment: 'Assignment', quiz: 'Quiz' };

async function teacherGetGrades(teacherId, { class_subject_id: csId, exam_type: examType }) {
  const classSubject = await getTeacherClassSubject(teacherId, csId);
  const [students] = await pool.query(
    `SELECT s.id AS student_id, s.student_code, s.first_name, s.last_name, s.photo, g.score
       FROM students s
       LEFT JOIN grades g ON g.student_id = s.id AND g.class_subject_id = ? AND g.exam_type = ?
      WHERE s.class_id = ?
      ORDER BY s.first_name, s.last_name`,
    [csId, examType, classSubject.class_id],
  );
  return { class_subject: classSubject, exam_type: examType, students };
}

/** Bulk save. A null score deletes that grade. */
async function teacherSaveGrades(user, { class_subject_id: csId, exam_type: examType, grades }) {
  const classSubject = await getTeacherClassSubject(user.teacherId, csId);
  const studentIds = grades.map((g) => g.student_id);

  const changed = await pool.withTransaction(async (conn) => {
    await assertStudentsInClass(conn, classSubject.class_id, studentIds);

    const [previous] = await conn.query(
      `SELECT student_id, score FROM grades
        WHERE class_subject_id = ? AND exam_type = ? AND student_id IN (?) FOR UPDATE`,
      [csId, examType, studentIds],
    );
    const before = new Map(previous.map((p) => [p.student_id, p.score]));

    const toSave = grades.filter((g) => g.score !== null);
    const toClear = grades.filter((g) => g.score === null).map((g) => g.student_id);

    if (toSave.length) {
      await conn.query(
        `INSERT INTO grades (student_id, class_subject_id, exam_type, score, graded_by) VALUES ?
         ON DUPLICATE KEY UPDATE score = VALUES(score), graded_by = VALUES(graded_by)`,
        [toSave.map((g) => [g.student_id, csId, examType, g.score, user.id])],
      );
    }
    if (toClear.length) {
      await conn.query('DELETE FROM grades WHERE class_subject_id = ? AND exam_type = ? AND student_id IN (?)', [
        csId,
        examType,
        toClear,
      ]);
    }

    return toSave.filter((g) => before.get(g.student_id) !== g.score);
  });

  if (changed.length) {
    const [users] = await pool.query('SELECT id, user_id FROM students WHERE id IN (?)', [
      changed.map((g) => g.student_id),
    ]);
    const userIdOf = new Map(users.map((u) => [u.id, u.user_id]));
    const label = `${classSubject.subject_name} – ${EXAM_LABELS[examType]}`;

    // Each student only gets their own score.
    await Promise.all(
      changed.map((g) =>
        notifySafely([userIdOf.get(g.student_id)], {
          type: 'grade',
          title: 'New grade posted',
          message: `${label}: ${g.score}/100`,
          link: '/student/grades',
        }),
      ),
    );
  }

  return teacherGetGrades(user.teacherId, { class_subject_id: csId, exam_type: examType });
}

/** A student's grades grouped by subject, with averages computed in SQL. */
async function getStudentGrades(studentId) {
  const [rows] = await pool.query(
    `SELECT sub.id AS subject_id, sub.code, sub.name, g.exam_type, g.score, g.updated_at
       FROM grades g
       JOIN class_subjects cs ON cs.id = g.class_subject_id
       JOIN subjects sub ON sub.id = cs.subject_id
      WHERE g.student_id = ?
      ORDER BY sub.name, FIELD(g.exam_type, 'quiz', 'assignment', 'midterm', 'final')`,
    [studentId],
  );

  const [averages] = await pool.query(
    `SELECT sub.id AS subject_id, ROUND(AVG(g.score), 2) AS average, COUNT(*) AS count
       FROM grades g
       JOIN class_subjects cs ON cs.id = g.class_subject_id
       JOIN subjects sub ON sub.id = cs.subject_id
      WHERE g.student_id = ?
      GROUP BY sub.id`,
    [studentId],
  );

  const [[overall]] = await pool.query(
    'SELECT ROUND(AVG(score), 2) AS average, COUNT(*) AS count FROM grades WHERE student_id = ?',
    [studentId],
  );

  const bySubject = new Map();
  rows.forEach((r) => {
    if (!bySubject.has(r.subject_id)) {
      const avg = averages.find((a) => a.subject_id === r.subject_id);
      bySubject.set(r.subject_id, {
        subject_id: r.subject_id,
        code: r.code,
        name: r.name,
        average: avg ? avg.average : null,
        grades: {},
      });
    }
    bySubject.get(r.subject_id).grades[r.exam_type] = r.score;
  });

  return { overall_average: overall.average, grade_count: overall.count, subjects: [...bySubject.values()] };
}

module.exports = { teacherGetGrades, teacherSaveGrades, getStudentGrades, EXAM_LABELS };
