// Translate well-known library errors into proper HTTP statuses.
function normalize(error) {
  if (Number.isInteger(error.status)) {
    return { status: error.status, message: error.message };
  }
  if (error.name === 'MulterError') {
    const message =
      error.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 2 MB)' : `Upload error: ${error.message}`;
    return { status: 400, message };
  }
  if (error.code === 'ER_DUP_ENTRY') {
    return { status: 409, message: 'A record with these details already exists' };
  }
  if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    return { status: 400, message: 'A referenced record does not exist' };
  }
  return { status: 500, message: 'Internal server error' };
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const { status, message } = normalize(error);

  if (status >= 500) {
    console.error(error);
  }

  return res.status(status).json({
    success: false,
    message,
  });
}

module.exports = errorHandler;
