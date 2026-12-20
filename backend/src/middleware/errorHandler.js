// Any URL that matched no route.
exports.notFound = (req, res) =>
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });

// Every error ends up here and leaves in one shape: { message, errors? }.
// Express recognises an error handler by its 4 arguments, so `next` must stay.
exports.errorHandler = (err, req, res, next) => {
  // Duplicate value on a unique field (e.g. email).
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const message = `${field} already exists`;
    return res.status(409).json({ message, errors: [{ field, message }] });
  }
  // Mongoose schema validation failed.
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return res.status(400).json({ message: 'Validation failed', errors });
  }
  // Malformed id such as /api/users/abc.
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  // Client mistakes from Express itself, e.g. broken JSON in the request body.
  if (err.status && err.status < 500) return res.status(err.status).json({ message: err.message });

  console.error(err);
  res.status(500).json({ message: 'Server error' });
};
