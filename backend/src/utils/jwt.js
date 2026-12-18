const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { jwtSecret, jwtExpiresIn } = require('../config/env');

const ALGORITHM = 'HS256';

/**
 * A short fingerprint of the user's current password hash. It is put in the token, and the
 * auth middleware compares it on every request, so changing or resetting a password
 * immediately invalidates all older tokens.
 */
function passwordVersion(passwordHash) {
  return crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);
}

/** Short-lived access token. sid = the login session, so logging out stops it immediately. */
function signToken(user, passwordHash, sessionId) {
  return jwt.sign(
    { sub: String(user.id), role: user.role, pv: passwordVersion(passwordHash), sid: sessionId },
    jwtSecret,
    { expiresIn: jwtExpiresIn, algorithm: ALGORITHM },
  );
}

function verifyToken(token) {
  return jwt.verify(token, jwtSecret, { algorithms: [ALGORITHM] });
}

module.exports = { signToken, verifyToken, passwordVersion };
