const { Joi, id, isoDate, email, name, phone, gender } = require('./common');

const classBody = Joi.object({
  name: name.required(),
  academic_year: Joi.string()
    .trim()
    .pattern(/^\d{4}-\d{4}$/)
    .message('Academic year must look like 2026-2027')
    .required(),
});

const subjectBody = Joi.object({
  code: Joi.string()
    .trim()
    .uppercase()
    .pattern(/^[A-Z0-9-]{2,20}$/)
    .message('Code must be 2-20 letters, numbers or dashes (e.g. MATH101)')
    .required(),
  name: name.required(),
});

const teacherFields = {
  email: email.required(),
  first_name: name.required(),
  last_name: name.required(),
  gender,
  phone,
};

const teacherCreate = Joi.object(teacherFields);
const teacherUpdate = Joi.object({ ...teacherFields, is_active: Joi.boolean().default(true) });

const classSubjectQuery = Joi.object({ class_id: id });

const classSubjectCreate = Joi.object({
  class_id: id.required(),
  subject_id: id.required(),
  teacher_id: id.allow(null).default(null),
});

const classSubjectUpdate = Joi.object({ teacher_id: id.allow(null).required() });

const announcementBody = Joi.object({
  title: Joi.string().trim().min(1).max(150).required(),
  message: Joi.string().trim().min(1).max(2000).required(),
  target_role: Joi.string().valid('all', 'teacher', 'student').default('all'),
  target_class_id: id.allow(null).default(null),
});

// Used by both admin and teacher reports.
const reportQuery = Joi.object({ class_id: id, from: isoDate, to: isoDate });

const exportParams = Joi.object({ kind: Joi.string().valid('attendance', 'grades').required() });
const exportQuery = reportQuery.keys({ format: Joi.string().valid('xlsx', 'pdf').required() });

module.exports = {
  classBody,
  subjectBody,
  teacherCreate,
  teacherUpdate,
  classSubjectQuery,
  classSubjectCreate,
  classSubjectUpdate,
  announcementBody,
  reportQuery,
  exportParams,
  exportQuery,
};
