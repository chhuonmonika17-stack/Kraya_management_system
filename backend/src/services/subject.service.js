const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { likeTerm, paginate, pageResult } = require('../utils/query');

function rethrowDuplicate(error) {
  if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'A subject with this code already exists');
  throw error;
}

async function listSubjects(query) {
  const { limit, offset } = paginate(query);
  const params = [];
  let where = '';

  if (query.search) {
    where = 'WHERE s.code LIKE ? OR s.name LIKE ?';
    params.push(likeTerm(query.search), likeTerm(query.search));
  }

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM subjects s ${where}`, params);
  const [items] = await pool.query(
    `SELECT s.id, s.code, s.name, s.created_at,
            (SELECT COUNT(*) FROM class_subjects cs WHERE cs.subject_id = s.id) AS class_count
       FROM subjects s ${where}
      ORDER BY s.code
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );

  return pageResult(items, total, query);
}

async function getSubject(id) {
  const [[row]] = await pool.query('SELECT id, code, name FROM subjects WHERE id = ?', [id]);
  if (!row) throw new ApiError(404, 'Subject not found');
  return row;
}

async function createSubject({ code, name }) {
  try {
    const [result] = await pool.query('INSERT INTO subjects (code, name) VALUES (?, ?)', [code, name]);
    return getSubject(result.insertId);
  } catch (error) {
    return rethrowDuplicate(error);
  }
}

async function updateSubject(id, { code, name }) {
  await getSubject(id);
  try {
    await pool.query('UPDATE subjects SET code = ?, name = ? WHERE id = ?', [code, name, id]);
  } catch (error) {
    rethrowDuplicate(error);
  }
  return getSubject(id);
}

async function deleteSubject(id) {
  await getSubject(id);
  const [[{ classes }]] = await pool.query(
    'SELECT COUNT(*) AS classes FROM class_subjects WHERE subject_id = ?',
    [id],
  );
  if (classes > 0) {
    // Deleting would also delete every grade recorded for it.
    throw new ApiError(409, `This subject is used by ${classes} class(es). Remove it from those classes first.`);
  }
  await pool.query('DELETE FROM subjects WHERE id = ?', [id]);
}

module.exports = { listSubjects, getSubject, createSubject, updateSubject, deleteSubject };
