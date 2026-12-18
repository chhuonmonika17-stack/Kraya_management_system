const { Joi, id, isoDate, optionalText } = require('./common');

const attendanceQuery = Joi.object({
  class_id: id.required(),
  date: isoDate.required(),
});

const attendanceSave = Joi.object({
  class_id: id.required(),
  date: isoDate.required(),
  records: Joi.array()
    .items(
      Joi.object({
        student_id: id.required(),
        status: Joi.string().valid('present', 'absent', 'late').required(),
        note: optionalText(255),
      }),
    )
    .min(1)
    .max(500)
    .unique('student_id')
    .required(),
});

const qrOpen = Joi.object({
  class_id: id.required(),
  minutes: Joi.number().integer().min(1).max(60).default(10),
  late_after_minutes: Joi.number().integer().min(1).max(60).allow(null).default(null),
});

const qrScan = Joi.object({
  session_id: id.required(),
  code: Joi.string().pattern(/^[A-Za-z0-9_-]{16}$/).required(),
});

module.exports = { attendanceQuery, attendanceSave, qrOpen, qrScan };
