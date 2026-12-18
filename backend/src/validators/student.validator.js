const { Joi, id, isoDate, email, name, phone, gender, optionalText, listQuery } = require('./common');

const studentFields = {
  email: email.required(),
  first_name: name.required(),
  last_name: name.required(),
  gender,
  date_of_birth: isoDate.allow(null, '').empty('').default(null),
  phone,
  address: optionalText(255),
  class_id: id.allow(null).default(null),
};

const studentCreate = Joi.object(studentFields);
const studentUpdate = Joi.object({ ...studentFields, is_active: Joi.boolean().default(true) });

const studentListQuery = listQuery.keys({ class_id: id });

module.exports = { studentCreate, studentUpdate, studentListQuery };
