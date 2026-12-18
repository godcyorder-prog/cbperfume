const config = require('../config');

function notFoundApi(req, res) {
  res.status(404).json({ error: 'Not found.' });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong.';

  if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0] || 'value';
    message = field === 'email' ? 'An account with this email already exists.' : `That ${field} is already in use.`;
  } else if (err.name === 'ValidationError') {
    status = 400;
  } else if (err.name === 'CastError') {
    status = 404;
    message = 'Not found.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request is too large.';
  } else if (err.name === 'MulterError') {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large.' : 'Upload failed.';
  }

  if (status >= 500) {
    console.error('[error]', req.method, req.originalUrl, err);
    if (config.isProd) message = 'Something went wrong. Please try again.';
  }
  res.status(status).json({ error: message, ...(err.details ? { details: err.details } : {}) });
}

module.exports = { notFoundApi, errorHandler };
