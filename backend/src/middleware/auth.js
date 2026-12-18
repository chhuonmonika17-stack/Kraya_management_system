const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { verifyToken } = require('../utils/jwt');
const { loadAuthUser } = require('../services/auth.service');

/**
 * Checks the Bearer token, then reloads the user from the database on every request so
 * deactivated users, logouts, reset passwords and role changes take effect immediately.
 */
async function authenticate(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    throw new ApiError(401, 'Authentication required');
  }

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new ApiError(401, 'Session expired or invalid. Please log in again.');
  }

  const loaded = await loadAuthUser(Number(payload.sub), payload.sid);

  if (!loaded || !loaded.user.isActive || !loaded.sessionActive || loaded.pv !== payload.pv) {
    throw new ApiError(401, 'Session expired or invalid. Please log in again.');
  }

  req.sessionId = payload.sid;
  return loaded.user;
}

/** Normal routes: user must be logged in AND have changed their temporary password. */
const auth = asyncHandler(async (req, res, next) => {
  const user = await authenticate(req);
  if (user.mustChangePassword) {
    throw new ApiError(403, 'You must change your temporary password before continuing.');
  }
  req.user = user;
  next();
});

/** Only for /auth/me and /auth/change-password, which must work with a temporary password. */
const authAllowPasswordChange = asyncHandler(async (req, res, next) => {
  req.user = await authenticate(req);
  next();
});

module.exports = { auth, authAllowPasswordChange };
