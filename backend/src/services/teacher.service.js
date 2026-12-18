const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { likeTerm, paginate, pageResult } = require('../utils/query');
const { createAccount, updateAccountEmail } = require('./auth.service');
const { deletePhoto } = require('../middleware/upload');
const { assertTeacherOfClass } = require('./access.service');

const TEACHER_COLUMNS = `
  t.id, t.user_id, t.first_name, t.last_name, t.gender, t.phone, t.photo, t.created_at,
  u.email, u.is_active, u.last_login_at`;

async function listTeachers(query) {
  const { limit, offset } = paginate(query);
  const params = [];
  let where = '';

  if (query.search) {
    const term = likeTerm(query.search);
    where = `WHERE t.first_name LIKE ? OR t.last_name LIKE ? OR CONCAT(t.first_name, ' ', t.last_name) LIKE ?
             OR u.email LIKE ? OR t.phone LIKE ?`;
    params.push(term, term, term, term, term);
  }

  const [[{ total }]] = await pool.query(
    `SELECT COUNT(*) AS total FROM teachers t JOIN users u ON u.id = t.user_id ${where}`,
    params,
  );
  const [items] = await pool.query(
    `SELECT ${TEACHER_COLUMNS},
            (SELECT COUNT(*) FROM class_subjects cs WHERE cs.teacher_id = t.id) AS assignment_count
       FROM teachers t JOIN users u ON u.id = t.user_id
       ${where}
      ORDER BY t.last_name, t.first_name
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return pageResult(items, total, query);
}

async function getTeacher(id) {
  const [[teacher]] = await pool.query(
    `SELECT ${TEACHER_COLUMNS} FROM teachers t JOIN users u ON u.id = t.user_id WHERE t.id = ?`,
    [id],
  );
  if (!teacher) throw new ApiError(404, 'Teacher not found');

  const [assignments] = await pool.query(
    `SELECT cs.id, c.name AS class_name, c.academic_year, s.code AS subject_code, s.name AS subject_name
       FROM class_subjects cs
       JOIN classes c ON c.id = cs.class_id
       JOIN subjects s ON s.id = cs.subject_id
      WHERE cs.teacher_id = ?
      ORDER BY c.name, s.name`,
    [id],
  );

  return { ...teacher, assignments };
}

/** Creates the login (users) and the profile (teachers) together, or neither. */
async function createTeacher(data) {
  const { teacherId, temporaryPassword } = await pool.withTransaction(async (conn) => {
    const account = await createAccount(conn, data.email, 'teacher');
    const [result] = await conn.query(
      'INSERT INTO teachers (user_id, first_name, last_name, gender, phone) VALUES (?, ?, ?, ?, ?)',
      [account.userId, data.first_name, data.last_name, data.gender, data.phone],
    );
    return { teacherId: result.insertId, temporaryPassword: account.temporaryPassword };
  });

  // The temporary password is returned ONCE here and never stored in plain text.
  return { teacher: await getTeacher(teacherId), temporaryPassword };
}

async function updateTeacher(id, data) {
  const teacher = await getTeacher(id);
  await pool.withTransaction(async (conn) => {
    await updateAccountEmail(conn, teacher.user_id, data.email);
    await conn.query('UPDATE users SET is_active = ? WHERE id = ?', [data.is_active, teacher.user_id]);
    await conn.query(
      'UPDATE teachers SET first_name = ?, last_name = ?, gender = ?, phone = ? WHERE id = ?',
      [data.first_name, data.last_name, data.gender, data.phone, id],
    );
  });
  return getTeacher(id);
}

/** Deleting the user cascades to the teacher row; their class_subjects become unassigned. */
async function deleteTeacher(id) {
  const teacher = await getTeacher(id);
  await pool.query('DELETE FROM users WHERE id = ?', [teacher.user_id]);
  await deletePhoto(teacher.photo);
}

async function setTeacherPhoto(id, filename) {
  const teacher = await getTeacher(id);
  await pool.query('UPDATE teachers SET photo = ? WHERE id = ?', [filename, id]);
  await deletePhoto(teacher.photo);
  return getTeacher(id);
}

// ---------- teacher portal (the logged-in teacher's own data) ----------

/** Classes and subjects assigned to this teacher. */
async function getMyClasses(teacherId) {
  const [rows] = await pool.query(
    `SELECT cs.id AS class_subject_id, c.id AS class_id, c.name AS class_name, c.academic_year,
            s.id AS subject_id, s.code AS subject_code, s.name AS subject_name,
            (SELECT COUNT(*) FROM students st WHERE st.class_id = c.id) AS student_count
       FROM class_subjects cs
       JOIN classes c ON c.id = cs.class_id
       JOIN subjects s ON s.id = cs.subject_id
      WHERE cs.teacher_id = ?
      ORDER BY c.academic_year DESC, c.name, s.name`,
    [teacherId],
  );

  // Group subjects under their class for the UI.
  const classes = new Map();
  rows.forEach((r) => {
    if (!classes.has(r.class_id)) {
      classes.set(r.class_id, {
        class_id: r.class_id,
        class_name: r.class_name,
        academic_year: r.academic_year,
        student_count: r.student_count,
        subjects: [],
      });
    }
    classes.get(r.class_id).subjects.push({
      class_subject_id: r.class_subject_id,
      subject_id: r.subject_id,
      subject_code: r.subject_code,
      subject_name: r.subject_name,
    });
  });

  return [...classes.values()];
}

async function getMyClassStudents(teacherId, classId) {
  await assertTeacherOfClass(teacherId, classId);

  const [rows] = await pool.query(
    `SELECT s.id, s.student_code, s.first_name, s.last_name, s.gender, s.photo, u.email,
            (SELECT ROUND(AVG(g.score), 2) FROM grades g
               JOIN class_subjects cs ON cs.id = g.class_subject_id
              WHERE g.student_id = s.id AND cs.class_id = s.class_id AND cs.teacher_id = ?) AS my_average,
            (SELECT ROUND(100 * SUM(a.status <> 'absent') / COUNT(*), 1) FROM attendance a
              WHERE a.student_id = s.id AND a.class_id = s.class_id) AS attendance_rate
       FROM students s JOIN users u ON u.id = s.user_id
      WHERE s.class_id = ?
      ORDER BY s.first_name, s.last_name`,
    [teacherId, classId],
  );
  return rows;
}

module.exports = {
  listTeachers,
  getTeacher,
  createTeacher,
  updateTeacher,
  deleteTeacher,
  setTeacherPhoto,
  getMyClasses,
  getMyClassStudents,
};
