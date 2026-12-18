import api, { crud, uploadPhoto } from './api';

export default {
  // admin
  ...crud('/admin/teachers'),
  all: async () => (await api.get('/admin/teachers', { params: { limit: 100 } })).items,
  uploadPhoto: (id, file) => uploadPhoto(`/admin/teachers/${id}/photo`, file),

  // logged-in teacher
  dashboard: () => api.get('/teacher/dashboard'),
  reports: (params) => api.get('/teacher/reports', { params }),
  /** kind: 'attendance' | 'grades'; params.format: 'xlsx' | 'pdf' */
  exportReport: (kind, params) =>
    api.get(`/teacher/exports/${kind}`, { params, responseType: 'blob', timeout: 60000 }),
  myClasses: () => api.get('/teacher/classes'),
  classStudents: (classId) => api.get(`/teacher/classes/${classId}/students`),
};
