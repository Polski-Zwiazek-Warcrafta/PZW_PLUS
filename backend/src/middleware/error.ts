import type { ErrorRequestHandler } from 'express';

export const handleError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  const status =
    Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request' });
};
