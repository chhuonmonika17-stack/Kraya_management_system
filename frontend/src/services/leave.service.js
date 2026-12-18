import api from './api';
import { idempotencyHeader } from '@/utils/idempotency';

// Leave ("permission") requests. The server takes the requester from the login token.
export default {
  // student
  studentMine: (params) => api.get('/me/leave', { params }),
  studentCreate: (data, key) => api.post('/me/leave', data, idempotencyHeader(key)),
  studentCancel: (id) => api.post(`/me/leave/${id}/cancel`),

  // teacher: my own requests to the admin
  teacherMine: (params) => api.get('/teacher/leave', { params }),
  teacherCreate: (data, key) => api.post('/teacher/leave', data, idempotencyHeader(key)),
  teacherCancel: (id) => api.post(`/teacher/leave/${id}/cancel`),
  // teacher: requests from students of my classes
  teacherInbox: (params) => api.get('/teacher/leave/students', { params }),
  teacherReview: (id, data) => api.post(`/teacher/leave/${id}/review`, data),

  // admin
  adminInbox: (params) => api.get('/admin/leave', { params }),
  adminReview: (id, data) => api.post(`/admin/leave/${id}/review`, data),

  // teacher announcements to their own classes
  announcements: (params) => api.get('/teacher/announcements', { params }),
  announce: (data, key) => api.post('/teacher/announcements', data, idempotencyHeader(key)),
  removeAnnouncement: (id) => api.delete(`/teacher/announcements/${id}`),
};

export const LEAVE_TYPES = [
  { value: 'sick', label: 'Sick', icon: 'FirstAidKit' },
  { value: 'family', label: 'Family', icon: 'House' },
  { value: 'personal', label: 'Personal', icon: 'User' },
  { value: 'other', label: 'Other', icon: 'More' },
];

export const LEAVE_STATUS = {
  pending: { label: 'Pending', type: 'warning', icon: 'Clock' },
  approved: { label: 'Approved', type: 'success', icon: 'CircleCheck' },
  rejected: { label: 'Not approved', type: 'danger', icon: 'CircleClose' },
  cancelled: { label: 'Cancelled', type: 'info', icon: 'RemoveFilled' },
};
