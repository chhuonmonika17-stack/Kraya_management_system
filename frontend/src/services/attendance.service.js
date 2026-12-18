import api from './api';

export default {
  get: (classId, date) => api.get('/teacher/attendance', { params: { class_id: classId, date } }),
  save: (classId, date, records) => api.put('/teacher/attendance', { class_id: classId, date, records }),

  // QR check-in (teacher)
  qrOpen: (classId, minutes, lateAfterMinutes) =>
    api.post('/teacher/attendance/qr', { class_id: classId, minutes, late_after_minutes: lateAfterMinutes }),
  qrGet: (sessionId) => api.get(`/teacher/attendance/qr/${sessionId}`),
  qrClose: (sessionId) => api.post(`/teacher/attendance/qr/${sessionId}/close`),

  // QR check-in (student) — the server takes the student from the token
  scan: (sessionId, code) => api.post('/me/attendance/scan', { session_id: sessionId, code }),
};
