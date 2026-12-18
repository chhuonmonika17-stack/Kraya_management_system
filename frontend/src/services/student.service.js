import api, { crud, uploadPhoto } from './api';

export default {
  // admin
  ...crud('/admin/students'),
  uploadPhoto: (id, file) => uploadPhoto(`/admin/students/${id}/photo`, file),

  // logged-in student (the server takes the student id from the token)
  dashboard: () => api.get('/me/dashboard'),
  profile: () => api.get('/me/profile'),
  grades: () => api.get('/me/grades'),
  attendance: () => api.get('/me/attendance'),
  subjects: () => api.get('/me/subjects'),
  reportCard: () => api.get('/me/report-card', { responseType: 'blob' }),
};
