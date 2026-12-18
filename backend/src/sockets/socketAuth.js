const { verifyToken } = require('../utils/jwt');
const { loadAuthUser } = require('../services/auth.service');

/**
 * Socket.IO handshake check. Same rules as the HTTP auth middleware:
 * valid token, active session and account, unchanged password, temporary password already changed.
 */
async function socketAuth(socket, next) {
  try {
    const token = socket.handshake.auth && socket.handshake.auth.token;
    if (!token) return next(new Error('Authentication required'));

    const payload = verifyToken(token);
    const loaded = await loadAuthUser(Number(payload.sub), payload.sid);

    if (!loaded || !loaded.user.isActive || !loaded.sessionActive || loaded.pv !== payload.pv || loaded.user.mustChangePassword) {
      return next(new Error('Authentication failed'));
    }

    socket.data.user = loaded.user;
    socket.data.pv = loaded.pv; // re-checked before every chat message
    socket.data.sessionId = payload.sid;
    socket.data.tokenExpiresAt = payload.exp * 1000;
    return next();
  } catch {
    return next(new Error('Authentication failed'));
  }
}

module.exports = socketAuth;
