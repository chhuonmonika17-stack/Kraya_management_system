// Login sessions and their refresh tokens.
// A refresh token looks like "<session id>.<secret>". Only a SHA-256 hash is stored, and the token is
// replaced (rotated) when it is used. If an old token shows up again, it was probably copied, so
// the whole session is ended and the user has to log in again.

const crypto = require('crypto');
const pool = require('../config/db');
const ApiError = require('../utils/ApiError');
const { refreshTokenDays } = require('../config/env');
const { disconnectSession } = require('../sockets/emitter');

const MAX_SESSION_DAYS = 30; // log in again after this long, even when used every day
// Several tabs can refresh at the same moment with the same cookie. Within this time after a
// rotation the token before it still works, and the token is not rotated again.
const GRACE_SECONDS = 30;
const TOKEN_PATTERN = /^([0-9a-f]{32})\.([A-Za-z0-9_-]{43})$/;

const hash = (token) => crypto.createHash('sha256').update(token).digest('hex');
const newToken = (sessionId) => `${sessionId}.${crypto.randomBytes(32).toString('base64url')}`;
const sessionExpired = () => new ApiError(401, 'Session expired or invalid. Please log in again.');

async function createSession(userId) {
  const sessionId = crypto.randomBytes(16).toString('hex');
  const refreshToken = newToken(sessionId);
  await pool.query('DELETE FROM user_sessions WHERE user_id = ? AND expires_at <= NOW()', [userId]);
  await pool.query(
    'INSERT INTO user_sessions (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, NOW() + INTERVAL ? DAY)',
    [sessionId, userId, hash(refreshToken), refreshTokenDays],
  );
  return { sessionId, refreshToken };
}

async function endSession(sessionId) {
  await pool.query('DELETE FROM user_sessions WHERE id = ?', [sessionId]);
  disconnectSession(sessionId);
}

/**
 * Checks a refresh token and rotates it.
 * Returns { userId, sessionId, refreshToken }; refreshToken is null when the cookie should stay as it is.
 */
async function useRefreshToken(token) {
  const [, sessionId] = TOKEN_PATTERN.exec(token || '') || [];
  if (!sessionId) throw sessionExpired();

  // token_hash in the WHERE clause: of several simultaneous requests, only one can rotate.
  const nextToken = newToken(sessionId);
  const tokenHash = hash(token);
  const [result] = await pool.query(
    `UPDATE user_sessions
        SET previous_hash = token_hash, token_hash = ?, rotated_at = NOW(),
            expires_at = LEAST(NOW() + INTERVAL ? DAY, created_at + INTERVAL ? DAY)
      WHERE id = ? AND token_hash = ? AND expires_at > NOW()
        AND (rotated_at IS NULL OR rotated_at <= NOW() - INTERVAL ? SECOND)`,
    [hash(nextToken), refreshTokenDays, MAX_SESSION_DAYS, sessionId, tokenHash, GRACE_SECONDS],
  );

  const [[session]] = await pool.query(
    `SELECT user_id, token_hash, previous_hash, expires_at > NOW() AS is_valid,
            (rotated_at IS NOT NULL AND rotated_at > NOW() - INTERVAL ? SECOND) AS in_grace
       FROM user_sessions WHERE id = ?`,
    [GRACE_SECONDS, sessionId],
  );
  if (!session) throw sessionExpired();
  if (result.affectedRows === 1) return { userId: session.user_id, sessionId, refreshToken: nextToken };

  const recentlyRotated = session.in_grace && [session.token_hash, session.previous_hash].includes(tokenHash);
  if (session.is_valid && recentlyRotated) return { userId: session.user_id, sessionId, refreshToken: null };

  if (session.is_valid) console.warn(`Refresh token reuse detected for user ${session.user_id}; session ended.`);
  await endSession(sessionId);
  throw sessionExpired();
}

/** Logout. The token itself proves who is asking, so this works after the access token expired. */
async function endSessionByToken(token) {
  const [, sessionId] = TOKEN_PATTERN.exec(token || '') || [];
  if (!sessionId) return;
  const tokenHash = hash(token);
  const [[session]] = await pool.query('SELECT id FROM user_sessions WHERE id = ? AND ? IN (token_hash, previous_hash)', [
    sessionId,
    tokenHash,
  ]);
  if (session) await endSession(sessionId);
}

/** After a password change or reset: log out everywhere, except (optionally) the current device. */
async function endUserSessions(userId, exceptSessionId = '') {
  const [sessions] = await pool.query('SELECT id FROM user_sessions WHERE user_id = ? AND id <> ?', [
    userId,
    exceptSessionId,
  ]);
  await Promise.all(sessions.map((s) => endSession(s.id)));
}

module.exports = { createSession, useRefreshToken, endSession, endSessionByToken, endUserSessions };
