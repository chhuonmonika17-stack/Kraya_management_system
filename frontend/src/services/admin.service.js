import api from './api';
import { idempotencyHeader } from '@/utils/idempotency';

export default {
  dashboard: () => api.get('/admin/dashboard'),
  reports: (params) => api.get('/admin/reports', { params }),
  /** kind: 'attendance' | 'grades'; params.format: 'xlsx' | 'pdf' */
  exportReport: (kind, params) =>
    api.get(`/admin/exports/${kind}`, { params, responseType: 'blob', timeout: 60000 }),
  resetPassword: (userId) => api.post(`/admin/users/${userId}/reset-password`),
  listAnnouncements: (params) => api.get('/admin/announcements', { params }),
  createAnnouncement: (data, key) => api.post('/admin/announcements', data, idempotencyHeader(key)),
  removeAnnouncement: (id) => api.delete(`/admin/announcements/${id}`),
};
