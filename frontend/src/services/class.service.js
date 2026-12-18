import api, { crud } from './api';

export default {
  ...crud('/admin/classes'),
  /** All classes for dropdowns. */
  all: async () => (await api.get('/admin/classes', { params: { limit: 100 } })).items,

  // class_subjects (which teacher teaches which subject in which class)
  listAssignments: (classId) => api.get('/admin/class-subjects', { params: { class_id: classId || undefined } }),
  assign: (data) => api.post('/admin/class-subjects', data),
  setTeacher: (id, teacherId) => api.patch(`/admin/class-subjects/${id}`, { teacher_id: teacherId }),
  removeAssignment: (id) => api.delete(`/admin/class-subjects/${id}`),
};
