// Wraps an async route handler so rejected promises reach the error handler (Express 4).
module.exports = (handler) => (req, res, next) => {
  Promise.resolve(handler(req, res, next)).catch(next);
};
