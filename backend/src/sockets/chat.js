// Socket.IO chat events. Every event is validated, rate-limited, and re-checks that the
// account is still active (and the password unchanged) before touching the database.
const { loadAuthUser } = require('../services/auth.service');
const chatService = require('../services/chat.service');
const { emitToUser } = require('./emitter');
const { once } = require('../utils/idempotency');
const { socketSend, socketConversation } = require('../validators/chat.validator');

const MESSAGE_LIMIT = { count: 10, windowMs: 10 * 1000 }; // max 10 messages per 10 s per socket
const TYPING_MIN_INTERVAL_MS = 1000;

function validatePayload(schema, payload) {
  const { error, value } = schema.validate(payload, { stripUnknown: true, convert: true });
  if (error) throw Object.assign(new Error(error.details[0].message), { status: 400 });
  return value;
}

/** Reload the user; disconnect the socket if the account was disabled or the password changed. */
async function freshUser(socket) {
  const loaded = await loadAuthUser(socket.data.user.id, socket.data.sessionId);
  if (!loaded || !loaded.user.isActive || !loaded.sessionActive || loaded.pv !== socket.data.pv) {
    socket.emit('session-expired');
    socket.disconnect(true);
    throw Object.assign(new Error('Session expired'), { status: 401 });
  }
  socket.data.user = loaded.user;
  return loaded.user;
}

function reply(ack, payload) {
  if (typeof ack === 'function') ack(payload);
}

function failure(error) {
  // Only show messages we created on purpose; hide unexpected internal errors.
  return { ok: false, error: error.status ? error.message : 'Something went wrong' };
}

function registerChatHandlers(socket) {
  const sentAt = [];
  let lastTyping = 0;

  socket.on('chat:send', async (payload, ack) => {
    try {
      const now = Date.now();
      while (sentAt.length && now - sentAt[0] > MESSAGE_LIMIT.windowMs) sentAt.shift();
      if (sentAt.length >= MESSAGE_LIMIT.count) {
        throw Object.assign(new Error('You are sending messages too fast. Please wait a moment.'), { status: 429 });
      }
      sentAt.push(now);

      const data = validatePayload(socketSend, payload);
      const user = await freshUser(socket);
      // A retry with the same client_id returns the first message instead of saving it twice.
      const message = await once(`chat:${user.id}`, data.client_id, [data.conversation_id, data.body], () =>
        chatService.sendMessage(user, data.conversation_id, data.body),
      );
      reply(ack, { ok: true, message });
    } catch (error) {
      if (!error.status) console.error('chat:send failed:', error);
      reply(ack, failure(error));
    }
  });

  socket.on('chat:typing', async (payload) => {
    try {
      const now = Date.now();
      if (now - lastTyping < TYPING_MIN_INTERVAL_MS) return;
      lastTyping = now;
      const data = validatePayload(socketConversation, payload);
      const conversation = await chatService.getMyConversation(socket.data.user.id, data.conversation_id);
      emitToUser(conversation.other_user_id, 'chat:typing', {
        conversation_id: data.conversation_id,
        user_id: socket.data.user.id,
      });
    } catch {
      /* typing indicators are best-effort */
    }
  });

  socket.on('chat:read', async (payload, ack) => {
    try {
      const data = validatePayload(socketConversation, payload);
      const user = await freshUser(socket);
      reply(ack, { ok: true, marked: await chatService.markRead(user.id, data.conversation_id) });
    } catch (error) {
      reply(ack, failure(error));
    }
  });
}

/** Tell conversation partners that this user came online / went offline. */
async function broadcastPresence(userId, online) {
  try {
    const partners = await chatService.conversationPartnerIds(userId);
    partners.forEach((id) => emitToUser(id, 'chat:presence', { user_id: userId, online }));
  } catch (error) {
    console.error('presence broadcast failed:', error.message);
  }
}

module.exports = { registerChatHandlers, broadcastPresence };
