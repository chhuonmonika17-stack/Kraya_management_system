const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { likeTerm, paginate, pageResult } = require('../utils/query');

function rethrowDuplicate(error) {
  if (error.code === 'ER_DUP_ENTRY') {
    throw new ApiError(409, 'A class with this name already exists for that academic year');
  }
  throw error;
}

async function listClasses(query) {
  const { limit, offset } = paginate(query);
  const params = [];
  let where = '';

  if (query.search) {
    where = 'WHERE c.name LIKE ? OR c.academic_year LIKE ?';
    params.push(likeTerm(query.search), likeTerm(query.search));
  }

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM classes c ${where}`, params);
  const [items] = await pool.query(
    `SELECT c.id, c.name, c.academic_year, c.created_at,
            (SELECT COUNT(*) FROM students s WHERE s.class_id = c.id) AS student_count,
            (SELECT COUNT(*) FROM class_subjects cs WHERE cs.class_id = c.id) AS subject_count
       FROM classes c ${where}
      ORDER BY c.academic_year DESC, c.name
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return pageResult(items, total, query);
}

async function getClass(id) {
  const [[row]] = await pool.query('SELECT id, name, academic_year FROM classes WHERE id = ?', [id]);
  if (!row) throw new ApiError(404, 'Class not found');
  return row;
}

async function createClass({ name, academic_year }) {
  try {
    const [result] = await pool.query('INSERT INTO classes (name, academic_year) VALUES (?, ?)', [
      name,
      academic_year,
    ]);
    return getClass(result.insertId);
  } catch (error) {
    return rethrowDuplicate(error);
  }
}

async function updateClass(id, { name, academic_year }) {
  await getClass(id);
  try {
    await pool.query('UPDATE classes SET name = ?, academic_year = ? WHERE id = ?', [name, academic_year, id]);
  } catch (error) {
    rethrowDuplicate(error);
  }
  return getClass(id);
}

async function deleteClass(id) {
  await getClass(id);
  const [[{ students }]] = await pool.query('SELECT COUNT(*) AS students FROM students WHERE class_id = ?', [id]);
  if (students > 0) {
    throw new ApiError(409, `This class still has ${students} student(s). Move them to another class first.`);
  }
  await pool.query('DELETE FROM classes WHERE id = ?', [id]);
}

// ---------- class_subjects: which teacher teaches which subject in which class ----------

async function listAssignments({ class_id: classId }) {
  const [rows] = await pool.query(
    `SELECT cs.id, cs.class_id, c.name AS class_name, c.academic_year,
            cs.subject_id, s.code AS subject_code, s.name AS subject_name,
            cs.teacher_id, t.first_name AS teacher_first_name, t.last_name AS teacher_last_name
       FROM class_subjects cs
       JOIN classes c ON c.id = cs.class_id
       JOIN subjects s ON s.id = cs.subject_id
       LEFT JOIN teachers t ON t.id = cs.teacher_id
      ${classId ? 'WHERE cs.class_id = ?' : ''}
      ORDER BY c.academic_year DESC, c.name, s.name`,
    classId ? [classId] : [],
  );
  return rows;
}

async function getAssignment(id) {
  const [[row]] = await pool.query(
    'SELECT id, class_id, subject_id, teacher_id FROM class_subjects WHERE id = ?',
    [id],
  );
  if (!row) throw new ApiError(404, 'Class subject not found');
  return row;
}

/** Adds a subject to a class (or changes its teacher if it is already there). */
async function upsertAssignment({ class_id, subject_id, teacher_id }) {
  const [result] = await pool.query(
    `INSERT INTO class_subjects (class_id, subject_id, teacher_id) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE teacher_id = VALUES(teacher_id), id = LAST_INSERT_ID(id)`,
    [class_id, subject_id, teacher_id],
  );
  return getAssignment(result.insertId);
}

async function setAssignmentTeacher(id, teacherId) {
  await getAssignment(id);
  await pool.query('UPDATE class_subjects SET teacher_id = ? WHERE id = ?', [teacherId, id]);
  return getAssignment(id);
}

async function deleteAssignment(id) {
  await getAssignment(id);
  await pool.query('DELETE FROM class_subjects WHERE id = ?', [id]);
}

module.exports = {
  listClasses,
  getClass,
  createClass,
  updateClass,
  deleteClass,
  listAssignments,
  upsertAssignment,
  setAssignmentTeacher,
  deleteAssignment,
};
