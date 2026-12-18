// Holds the Socket.IO server and who is online, so services can push events
// without importing the socket setup (avoids circular requires).

let io = null;
const onlineCounts = new Map(); // userId -> number of open sockets (tabs/devices)

function setIo(server) {
  io = server;
}

function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

/** Logout or revoked session: close its live connections (all tabs of that browser). */
function disconnectSession(sessionId) {
  if (!io) return;
  io.to(`session:${sessionId}`).emit('session-expired');
  io.in(`session:${sessionId}`).disconnectSockets(true);
}

/** Returns true if this was the user's first open socket (they just came online). */
function markOnline(userId) {
  const count = (onlineCounts.get(userId) || 0) + 1;
  onlineCounts.set(userId, count);
  return count === 1;
}

/** Returns true if this was the user's last open socket (they just went offline). */
function markOffline(userId) {
  const count = (onlineCounts.get(userId) || 1) - 1;
  if (count <= 0) {
    onlineCounts.delete(userId);
    return true;
  }
  onlineCounts.set(userId, count);
  return false;
}

function isOnline(userId) {
  return onlineCounts.has(userId);
}

module.exports = { setIo, emitToUser, disconnectSession, markOnline, markOffline, isOnline };
