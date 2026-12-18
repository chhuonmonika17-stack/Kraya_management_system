import api from './api';

export default {
  list: (params) => api.get('/notifications', { params }),
  unreadCount: async () => (await api.get('/notifications/unread-count')).count,
  markRead: (id) => api.patch(`/notifications/${id}/read`),
  markAllRead: () => api.patch('/notifications/read-all'),
};
