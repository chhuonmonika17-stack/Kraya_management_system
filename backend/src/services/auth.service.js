const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { hashPassword, verifyPassword, generateTempPassword } = require('../utils/password');
const { signToken, passwordVersion } = require('../utils/jwt');
const sessions = require('./session.service');

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// Comparing against a real hash when the email doesn't exist keeps response times the same,
// so attackers can't discover which emails are registered by timing the login.
let dummyHashPromise;
function getDummyHash() {
  dummyHashPromise = dummyHashPromise || hashPassword('timing-equalizer-not-a-real-password');
  return dummyHashPromise;
}

/**
 * Loads everything the app needs to know about a logged-in user (one query).
 * Returns { user, pv, sessionActive } where pv is the password-version fingerprint, or null if not found.
 * sessionActive is false once that login session was logged out, revoked or expired.
 */
async function loadAuthUser(userId, sessionId = null) {
  const [[row]] = await pool.query(
    `SELECT u.id, u.email, u.role, u.is_active, u.must_change_password, u.password_hash,
            t.id AS teacher_id, s.id AS student_id, s.class_id, s.student_code,
            COALESCE(t.first_name, s.first_name) AS first_name,
            COALESCE(t.last_name, s.last_name) AS last_name,
            COALESCE(t.photo, s.photo) AS photo,
            EXISTS (SELECT 1 FROM user_sessions us
                     WHERE us.id = ? AND us.user_id = u.id AND us.expires_at > NOW()) AS session_active
       FROM users u
       LEFT JOIN teachers t ON t.user_id = u.id
       LEFT JOIN students s ON s.user_id = u.id
      WHERE u.id = ?`,
    [sessionId, userId],
  );

  if (!row) return null;

  return {
    pv: passwordVersion(row.password_hash),
    passwordHash: row.password_hash,
    sessionActive: Boolean(row.session_active),
    user: {
      id: row.id,
      email: row.email,
      role: row.role,
      isActive: Boolean(row.is_active),
      mustChangePassword: Boolean(row.must_change_password),
      teacherId: row.teacher_id,
      studentId: row.student_id,
      classId: row.class_id,
      studentCode: row.student_code,
      firstName: row.first_name || (row.role === 'admin' ? 'Admin' : ''),
      lastName: row.last_name || '',
      photo: row.photo,
    },
  };
}

async function login(email, password) {
  const [[account]] = await pool.query(
    `SELECT id, password_hash, is_active, failed_login_attempts,
            (locked_until IS NOT NULL AND locked_until > NOW()) AS is_locked,
            TIMESTAMPDIFF(SECOND, NOW(), locked_until) AS lock_seconds
       FROM users WHERE email = ?`,
    [email],
  );

  if (!account) {
    await verifyPassword(password, await getDummyHash());
    throw new ApiError(401, 'Invalid email or password');
  }

  if (account.is_locked) {
    const minutes = Math.max(1, Math.ceil(account.lock_seconds / 60));
    throw new ApiError(423, `Account locked after too many failed attempts. Try again in ${minutes} minute(s).`);
  }

  const passwordOk = await verifyPassword(password, account.password_hash);

  if (!passwordOk) {
    // Atomic update. MySQL applies SET left to right, so locked_until is computed from the old count.
    await pool.query(
      `UPDATE users
          SET locked_until = IF(failed_login_attempts + 1 >= ?, NOW() + INTERVAL ? MINUTE, NULL),
              failed_login_attempts = IF(failed_login_attempts + 1 >= ?, 0, failed_login_attempts + 1)
        WHERE id = ?`,
      [MAX_FAILED_ATTEMPTS, LOCK_MINUTES, MAX_FAILED_ATTEMPTS, account.id],
    );

    if (account.failed_login_attempts + 1 >= MAX_FAILED_ATTEMPTS) {
      throw new ApiError(423, `Too many failed attempts. Account locked for ${LOCK_MINUTES} minutes.`);
    }
    throw new ApiError(401, 'Invalid email or password');
  }

  if (!account.is_active) {
    throw new ApiError(403, 'This account has been deactivated. Contact the administrator.');
  }

  await pool.query(
    'UPDATE users SET failed_login_attempts = 0, locked_until = NULL, last_login_at = NOW() WHERE id = ?',
    [account.id],
  );

  const { user, passwordHash } = await loadAuthUser(account.id);
  const { sessionId, refreshToken } = await sessions.createSession(account.id);
  return { token: signToken(user, passwordHash, sessionId), refreshToken, user };
}

/** Exchanges a refresh token for a new access token. refreshToken is null if the cookie stays the same. */
async function refresh(currentRefreshToken) {
  const { userId, sessionId, refreshToken } = await sessions.useRefreshToken(currentRefreshToken);
  const loaded = await loadAuthUser(userId);
  if (!loaded || !loaded.user.isActive) {
    await sessions.endSession(sessionId);
    throw new ApiError(401, 'Session expired or invalid. Please log in again.');
  }
  return { token: signToken(loaded.user, loaded.passwordHash, sessionId), refreshToken, user: loaded.user };
}

async function changePassword(userId, sessionId, currentPassword, newPassword) {
  const [[account]] = await pool.query('SELECT password_hash FROM users WHERE id = ?', [userId]);
  if (!account) throw new ApiError(404, 'User not found');

  if (!(await verifyPassword(currentPassword, account.password_hash))) {
    throw new ApiError(400, 'Current password is incorrect');
  }
  if (currentPassword === newPassword) {
    throw new ApiError(400, 'New password must be different from the current password');
  }

  const newHash = await hashPassword(newPassword);
  await pool.query('UPDATE users SET password_hash = ?, must_change_password = FALSE WHERE id = ?', [
    newHash,
    userId,
  ]);

  // Every other device is logged out. This one gets a new access token (the old one stopped
  // working because the password version changed).
  await sessions.endUserSessions(userId, sessionId);
  const { user, passwordHash } = await loadAuthUser(userId);
  return { token: signToken(user, passwordHash, sessionId), user };
}

/** Creates a users row with a random temporary password. Must run inside a transaction. */
async function createAccount(connection, email, role) {
  const temporaryPassword = generateTempPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  try {
    const [result] = await connection.query(
      'INSERT INTO users (email, password_hash, role, must_change_password) VALUES (?, ?, ?, TRUE)',
      [email, passwordHash, role],
    );
    return { userId: result.insertId, temporaryPassword };
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'This email is already in use');
    throw error;
  }
}

async function updateAccountEmail(connection, userId, email) {
  try {
    await connection.query('UPDATE users SET email = ? WHERE id = ?', [email, userId]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') throw new ApiError(409, 'This email is already in use');
    throw error;
  }
}

async function resetPassword(userId) {
  const [[account]] = await pool.query('SELECT id, email FROM users WHERE id = ?', [userId]);
  if (!account) throw new ApiError(404, 'User not found');

  const temporaryPassword = generateTempPassword();
  await pool.query(
    `UPDATE users SET password_hash = ?, must_change_password = TRUE,
            failed_login_attempts = 0, locked_until = NULL
      WHERE id = ?`,
    [await hashPassword(temporaryPassword), userId],
  );
  await sessions.endUserSessions(userId);

  return { email: account.email, temporaryPassword };
}

module.exports = {
  loadAuthUser,
  login,
  refresh,
  changePassword,
  createAccount,
  updateAccountEmail,
  resetPassword,
};
