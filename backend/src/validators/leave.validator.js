const { Joi, id, isoDate, optionalText } = require('./common');

const requestFields = {
  type: Joi.string().valid('sick', 'family', 'personal', 'other').required(),
  start_date: isoDate.required(),
  end_date: isoDate.required(),
  reason: Joi.string().trim().min(3).max(1000).required(),
};

const studentLeaveCreate = Joi.object(requestFields);

const teacherLeaveCreate = Joi.object({
  ...requestFields,
  announce: Joi.boolean().default(false), // also tell the students of all my classes
  announce_message: optionalText(1000),
});

const leaveReview = Joi.object({
  status: Joi.string().valid('approved', 'rejected').required(),
  note: optionalText(500),
});

const leaveListQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  status: Joi.string().valid('all', 'pending', 'approved', 'rejected', 'cancelled').default('all'),
  role: Joi.string().valid('all', 'student', 'teacher').default('all'),
});

const teacherAnnouncement = Joi.object({
  title: Joi.string().trim().min(1).max(150).required(),
  message: Joi.string().trim().min(1).max(2000).required(),
  class_id: id.allow(null).default(null), // null = all my classes
});

module.exports = { studentLeaveCreate, teacherLeaveCreate, leaveReview, leaveListQuery, teacherAnnouncement };
