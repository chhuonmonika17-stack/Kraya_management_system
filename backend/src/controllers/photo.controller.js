const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { PHOTO_DIR, PHOTO_FILENAME } = require('../middleware/upload');

/**
 * Serves an uploaded photo only to people allowed to see it:
 *  - admin: any photo
 *  - anyone: their own photo
 *  - teacher: photos of students in classes they teach
 */
async function canView(user, filename) {
  const [[owner]] = await pool.query(
    `SELECT user_id, class_id FROM students WHERE photo = ?
     UNION ALL
     SELECT user_id, NULL AS class_id FROM teachers WHERE photo = ?
     LIMIT 1`,
    [filename, filename],
  );
  if (!owner) throw new ApiError(404, 'Photo not found');

  if (user.role === 'admin' || owner.user_id === user.id) return true;

  if (user.role === 'teacher' && owner.class_id) {
    const [[row]] = await pool.query(
      'SELECT 1 AS ok FROM class_subjects WHERE teacher_id = ? AND class_id = ? LIMIT 1',
      [user.teacherId, owner.class_id],
    );
    return Boolean(row);
  }
  return false;
}

exports.serve = asyncHandler(async (req, res) => {
  const { filename } = req.params;
  if (!PHOTO_FILENAME.test(filename)) throw new ApiError(404, 'Photo not found');
  if (!(await canView(req.user, filename))) throw new ApiError(403, 'You cannot view this photo');

  res.set('Cache-Control', 'private, max-age=3600');
  res.sendFile(filename, { root: PHOTO_DIR });
});
