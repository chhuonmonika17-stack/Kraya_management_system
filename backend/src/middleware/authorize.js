const ApiError = require('../utils/ApiError');

/** Usage: router.use(auth, authorize('admin')) */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to access this resource'));
    }
    return next();
  };
}

module.exports = authorize;
