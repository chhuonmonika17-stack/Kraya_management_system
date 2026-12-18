import api from './api';
import { emit, emitWithAck } from './socket';

export default {
  contacts: (search) => api.get('/chat/contacts', { params: { search: search || undefined } }),
  conversations: () => api.get('/chat/conversations'),
  start: (userId) => api.post('/chat/conversations', { user_id: userId }),
  messages: (conversationId, before) =>
    api.get(`/chat/conversations/${conversationId}/messages`, { params: { before: before || undefined } }),
  unreadCount: async () => (await api.get('/chat/unread-count')).count,

  // Real-time (Socket.IO)
  /** clientId makes a retry safe: the server returns the first message instead of saving it twice. */
  send: async (conversationId, body, clientId) =>
    (await emitWithAck('chat:send', { conversation_id: conversationId, body, client_id: clientId })).message,
  markRead: (conversationId) => emitWithAck('chat:read', { conversation_id: conversationId }),
  typing: (conversationId) => emit('chat:typing', { conversation_id: conversationId }),
};
