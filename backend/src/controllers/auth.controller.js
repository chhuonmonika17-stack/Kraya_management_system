const asyncHandler = require('../utils/asyncHandler');
const { ok } = require('../utils/respond');
const authService = require('../services/auth.service');
const { endSessionByToken } = require('../services/session.service');
const { readRefreshCookie, setRefreshCookie, clearRefreshCookie } = require('../utils/refreshCookie');

exports.login = asyncHandler(async (req, res) => {
  const { token, refreshToken, user } = await authService.login(req.body.email, req.body.password);
  setRefreshCookie(res, refreshToken);
  ok(res, { token, role: user.role, must_change_password: user.mustChangePassword, user });
});

/** New access token from the refresh cookie. */
exports.refresh = asyncHandler(async (req, res) => {
  try {
    const { token, refreshToken, user } = await authService.refresh(readRefreshCookie(req));
    if (refreshToken) setRefreshCookie(res, refreshToken);
    ok(res, { token, user });
  } catch (error) {
    if (error.status === 401) clearRefreshCookie(res);
    throw error;
  }
});

exports.logout = asyncHandler(async (req, res) => {
  await endSessionByToken(readRefreshCookie(req));
  clearRefreshCookie(res);
  ok(res);
});

exports.me = asyncHandler(async (req, res) => ok(res, req.user));

exports.changePassword = asyncHandler(async (req, res) => {
  const { token, user } = await authService.changePassword(
    req.user.id,
    req.sessionId,
    req.body.currentPassword,
    req.body.newPassword,
  );
  ok(res, { token, user });
});

/** Admin: reset any user's password to a new temporary one. */
exports.resetPassword = asyncHandler(async (req, res) => {
  ok(res, await authService.resetPassword(req.params.id));
});
