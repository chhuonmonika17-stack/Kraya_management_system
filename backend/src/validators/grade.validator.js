const { Joi, id } = require('./common');

const examType = Joi.string().valid('midterm', 'final', 'assignment', 'quiz');

const gradeQuery = Joi.object({
  class_subject_id: id.required(),
  exam_type: examType.required(),
});

const gradeSave = Joi.object({
  class_subject_id: id.required(),
  exam_type: examType.required(),
  grades: Joi.array()
    .items(
      Joi.object({
        student_id: id.required(),
        // null clears an existing score
        score: Joi.number().min(0).max(100).precision(2).allow(null).required(),
      }),
    )
    .min(1)
    .max(500)
    .unique('student_id')
    .required(),
});

module.exports = { gradeQuery, gradeSave };
