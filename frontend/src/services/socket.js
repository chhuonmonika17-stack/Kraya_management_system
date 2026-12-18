import { io } from 'socket.io-client';
import { getAccessToken, renewOrEnd } from './session';

// One shared Socket.IO connection for the whole app (notifications + chat).
// Stores register their event handlers with on(); handlers survive reconnects.

let socket = null;
const handlers = new Map(); // event -> Set<handler>

/**
 * Connect with the access token (read again on every reconnect). The server only lets us into our
 * own private room.
 */
export function connectSocket() {
  if (socket) return socket;
  const current = io(import.meta.env.VITE_SOCKET_URL || undefined, {
    auth: (send) => send({ token: getAccessToken() }),
    transports: ['websocket', 'polling'],
  });
  socket = current;

  // The server closes the connection when the access token expires: renew it and reconnect.
  // After a network problem, try again a little later.
  let retryTimer = null;
  let rejections = 0;
  const renewAndReconnect = async () => {
    clearTimeout(retryTimer);
    try {
      await renewOrEnd();
      if (socket === current) current.connect();
    } catch (error) {
      if (socket === current && error.status !== 401) retryTimer = setTimeout(renewAndReconnect, 5000);
    }
  };
  current.on('session-expired', renewAndReconnect);
  current.on('connect', () => {
    rejections = 0;
  });
  current.on('connect_error', () => {
    // active = Socket.IO keeps retrying by itself; otherwise the server refused our token
    // (e.g. it expired while the laptop was asleep).
    if (current.active) return;
    rejections += 1;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(renewAndReconnect, rejections === 1 ? 0 : 5000);
  });

  handlers.forEach((set, event) => set.forEach((fn) => socket.on(event, fn)));
  return socket;
}

/** Use the new access token after a password change. */
export function reconnectSocket() {
  if (socket) socket.disconnect().connect();
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  handlers.clear();
}

export function on(event, handler) {
  if (!handlers.has(event)) handlers.set(event, new Set());
  handlers.get(event).add(handler);
  if (socket) socket.on(event, handler);
}

export function off(event, handler) {
  handlers.get(event)?.delete(handler);
  if (socket) socket.off(event, handler);
}

export function isConnected() {
  return Boolean(socket?.connected);
}

/** Fire-and-forget event (e.g. typing indicator). */
export function emit(event, payload) {
  if (socket) socket.emit(event, payload);
}

/** Emit and wait for the server's reply { ok, ... }. Rejects with a readable Error. */
export function emitWithAck(event, payload, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    if (!socket) {
      reject(new Error('Not connected to the server'));
      return;
    }
    socket.timeout(timeoutMs).emit(event, payload, (err, response) => {
      if (err) reject(new Error('The server did not respond. Check your connection.'));
      else if (!response?.ok) reject(new Error(response?.error || 'Request failed'));
      else resolve(response);
    });
  });
}
