const { Joi, email } = require('./common');

const newPassword = Joi.string()
  .min(8)
  .max(72) // bcrypt only uses the first 72 bytes
  .pattern(/[A-Za-z]/, 'letter')
  .pattern(/\d/, 'number')
  .messages({
    'string.min': 'New password must be at least 8 characters',
    'string.pattern.name': 'New password must contain at least one {#name}',
  });

const login = Joi.object({
  email: email.required(),
  password: Joi.string().max(200).required(),
});

const changePassword = Joi.object({
  currentPassword: Joi.string().max(200).required(),
  newPassword: newPassword.required(),
});

module.exports = { login, changePassword };
