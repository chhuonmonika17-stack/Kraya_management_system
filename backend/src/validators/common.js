const Joi = require('joi');

const id = Joi.number().integer().positive();
const isoDate = Joi.string()
  .pattern(/^\d{4}-\d{2}-\d{2}$/)
  .message('Date must be in YYYY-MM-DD format')
  .custom((value, helpers) => {
    const date = new Date(`${value}T00:00:00Z`); // 2026-02-31 would roll over to another day
    const exists = !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
    return exists ? value : helpers.message('This date does not exist');
  });
const email = Joi.string().trim().lowercase().email().max(255);
const name = Joi.string().trim().min(1).max(100);
const optionalText = (max) => Joi.string().trim().max(max).allow('', null).empty('').default(null);
const phone = Joi.string()
  .trim()
  .pattern(/^[0-9+()\-\s]{6,30}$/)
  .message('Phone number contains invalid characters')
  .allow('', null)
  .empty('')
  .default(null);
const gender = Joi.string().valid('male', 'female', 'other').allow(null, '').empty('').default(null);

const idParam = Joi.object({ id: id.required() });

const listQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(10),
  search: Joi.string().trim().max(100).allow('').default(''),
});

module.exports = { Joi, id, isoDate, email, name, optionalText, phone, gender, idParam, listQuery };
