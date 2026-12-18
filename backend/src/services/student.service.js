const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { likeTerm, paginate, pageResult } = require('../utils/query');
const { createAccount, updateAccountEmail } = require('./auth.service');
const { deletePhoto } = require('../middleware/upload');

const STUDENT_COLUMNS = `
  s.id, s.user_id, s.student_code, s.first_name, s.last_name, s.gender, s.date_of_birth,
  s.phone, s.address, s.photo, s.class_id, s.created_at,
  c.name AS class_name, c.academic_year, u.email, u.is_active, u.last_login_at`;

const STUDENT_FROM = `
  FROM students s
  JOIN users u ON u.id = s.user_id
  LEFT JOIN classes c ON c.id = s.class_id`;

async function listStudents(query) {
  const { limit, offset } = paginate(query);
  const conditions = [];
  const params = [];

  if (query.search) {
    const term = likeTerm(query.search);
    conditions.push(`(s.first_name LIKE ? OR s.last_name LIKE ? OR CONCAT(s.first_name, ' ', s.last_name) LIKE ?
                      OR s.student_code LIKE ? OR u.email LIKE ?)`);
    params.push(term, term, term, term, term);
  }
  if (query.class_id) {
    conditions.push('s.class_id = ?');
    params.push(query.class_id);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${STUDENT_FROM} ${where}`, params);
  const [items] = await pool.query(
    `SELECT ${STUDENT_COLUMNS} ${STUDENT_FROM} ${where}
      ORDER BY s.student_code
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return pageResult(items, total, query);
}

async function getStudent(id) {
  const [[student]] = await pool.query(`SELECT ${STUDENT_COLUMNS} ${STUDENT_FROM} WHERE s.id = ?`, [id]);
  if (!student) throw new ApiError(404, 'Student not found');
  return student;
}

async function assertClassExists(conn, classId) {
  if (!classId) return;
  const [[row]] = await conn.query('SELECT id FROM classes WHERE id = ?', [classId]);
  if (!row) throw new ApiError(400, 'Selected class does not exist');
}

/** Next code like STU-0001. Locks the rows it reads so two admins can't get the same code. */
async function nextStudentCode(conn) {
  const [[{ last }]] = await conn.query(
    `SELECT COALESCE(MAX(CAST(SUBSTRING(student_code, 5) AS UNSIGNED)), 0) AS last
       FROM students WHERE student_code LIKE 'STU-%' FOR UPDATE`,
  );
  return `STU-${String(last + 1).padStart(4, '0')}`;
}

async function createStudent(data) {
  const { studentId, temporaryPassword } = await pool.withTransaction(async (conn) => {
    await assertClassExists(conn, data.class_id);
    const account = await createAccount(conn, data.email, 'student');
    const code = await nextStudentCode(conn);
    const [result] = await conn.query(
      `INSERT INTO students
         (user_id, student_code, first_name, last_name, gender, date_of_birth, phone, address, class_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        account.userId,
        code,
        data.first_name,
        data.last_name,
        data.gender,
        data.date_of_birth,
        data.phone,
        data.address,
        data.class_id,
      ],
    );
    return { studentId: result.insertId, temporaryPassword: account.temporaryPassword };
  });

  return { student: await getStudent(studentId), temporaryPassword };
}

async function updateStudent(id, data) {
  const student = await getStudent(id);
  await pool.withTransaction(async (conn) => {
    await assertClassExists(conn, data.class_id);
    await updateAccountEmail(conn, student.user_id, data.email);
    await conn.query('UPDATE users SET is_active = ? WHERE id = ?', [data.is_active, student.user_id]);
    await conn.query(
      `UPDATE students SET first_name = ?, last_name = ?, gender = ?, date_of_birth = ?,
              phone = ?, address = ?, class_id = ?
        WHERE id = ?`,
      [
        data.first_name,
        data.last_name,
        data.gender,
        data.date_of_birth,
        data.phone,
        data.address,
        data.class_id,
        id,
      ],
    );
  });
  return getStudent(id);
}

async function deleteStudent(id) {
  const student = await getStudent(id);
  await pool.query('DELETE FROM users WHERE id = ?', [student.user_id]);
  await deletePhoto(student.photo);
}

async function setStudentPhoto(id, filename) {
  const student = await getStudent(id);
  await pool.query('UPDATE students SET photo = ? WHERE id = ?', [filename, id]);
  await deletePhoto(student.photo);
  return getStudent(id);
}

// ---------- student portal (always called with req.user.studentId, never a client value) ----------

async function getMyProfile(studentId) {
  const student = await getStudent(studentId);
  delete student.user_id;
  return student;
}

async function getMySubjects(classId) {
  if (!classId) return [];
  const [rows] = await pool.query(
    `SELECT cs.id AS class_subject_id, sub.code, sub.name,
            t.first_name AS teacher_first_name, t.last_name AS teacher_last_name
       FROM class_subjects cs
       JOIN subjects sub ON sub.id = cs.subject_id
       LEFT JOIN teachers t ON t.id = cs.teacher_id
      WHERE cs.class_id = ?
      ORDER BY sub.name`,
    [classId],
  );
  return rows;
}

module.exports = {
  listStudents,
  getStudent,
  createStudent,
  updateStudent,
  deleteStudent,
  setStudentPhoto,
  getMyProfile,
  getMySubjects,
};
