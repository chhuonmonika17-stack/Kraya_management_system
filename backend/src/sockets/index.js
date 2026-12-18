const { Server } = require('socket.io');
const { clientUrl } = require('../config/env');
const socketAuth = require('./socketAuth');
const { setIo, emitToUser, markOnline, markOffline } = require('./emitter');
const { registerChatHandlers, broadcastPresence } = require('./chat');

const MAX_TIMEOUT_MS = 2 ** 31 - 1; // setTimeout limit (~24 days)

/**
 * Every socket joins only its own private room "user:<id>". The server decides who gets what
 * by emitting to those rooms; clients can't join rooms themselves, so nobody can listen in
 * on another user's notifications or chats.
 */
function initSockets(httpServer) {
  const io = new Server(httpServer, { cors: { origin: clientUrl }, maxHttpBufferSize: 64 * 1024 });
  setIo(io);
  io.use(socketAuth);

  io.on('connection', (socket) => {
    const { user, sessionId, tokenExpiresAt } = socket.data;
    socket.join(`user:${user.id}`);
    socket.join(`session:${sessionId}`); // only used to disconnect it on logout

    if (markOnline(user.id)) broadcastPresence(user.id, true);
    registerChatHandlers(socket);

    // Disconnect when the access token expires so a stale login can't keep receiving data.
    // The client gets a new token with its refresh cookie and reconnects.
    const expiryTimer = setTimeout(
      () => {
        socket.emit('session-expired');
        socket.disconnect(true);
      },
      Math.min(Math.max(tokenExpiresAt - Date.now(), 0), MAX_TIMEOUT_MS),
    );

    socket.on('disconnect', () => {
      clearTimeout(expiryTimer);
      if (markOffline(user.id)) broadcastPresence(user.id, false);
    });
  });

  return io;
}

module.exports = { initSockets, emitToUser };
