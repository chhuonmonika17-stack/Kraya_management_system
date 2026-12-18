import api from './api';

export const EXAM_TYPES = [
  { value: 'quiz', label: 'Quiz' },
  { value: 'assignment', label: 'Assignment' },
  { value: 'midterm', label: 'Midterm' },
  { value: 'final', label: 'Final exam' },
];

export default {
  get: (classSubjectId, examType) =>
    api.get('/teacher/grades', { params: { class_subject_id: classSubjectId, exam_type: examType } }),
  save: (classSubjectId, examType, grades) =>
    api.put('/teacher/grades', { class_subject_id: classSubjectId, exam_type: examType, grades }),
};
