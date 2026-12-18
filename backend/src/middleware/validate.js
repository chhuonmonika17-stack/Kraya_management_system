const ApiError = require('../utils/ApiError');

/**
 * Validates req[source] with a Joi schema. Unknown fields are stripped and values are
 * converted (e.g. "5" -> 5), so controllers only ever see clean data.
 */
function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
      errors: { wrap: { label: false } },
    });

    if (error) {
      return next(new ApiError(400, error.details.map((d) => d.message).join('; ')));
    }

    req[source] = value;
    return next();
  };
}

module.exports = validate;
