export function ok(res, data, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data: data ?? null,
    error: null,
  });
}

export function fail(res, statusCode, code, message) {
  return res.status(statusCode).json({
    success: false,
    data: null,
    error: { code, message },
  });
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function errorMiddleware(err, _req, res, _next) {
  if (err?.name === 'ZodError') {
    const details = err.errors.map((e) => `${e.path.join('.') || 'body'}: ${e.message}`).join('; ');
    return fail(res, 400, 'VALIDATION_ERROR', details);
  }
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return fail(res, 413, 'FILE_TOO_LARGE', 'Uploaded file exceeds the maximum allowed size limit.');
  }
  if (err?.statusCode) {
    return fail(res, err.statusCode, err.code || 'REQUEST_ERROR', err.message);
  }
  console.error('[ARBOR-KK ERROR]', err);
  return fail(res, 500, 'INTERNAL_ERROR', err?.message || 'Unexpected internal server error');
}
