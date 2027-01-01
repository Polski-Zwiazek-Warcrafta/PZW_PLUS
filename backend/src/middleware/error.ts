import type { ErrorRequestHandler } from 'express';
import { logError } from '../log.js';

export const handleError: ErrorRequestHandler = (error, req, res, next) => {
  const status =
    Number.isInteger(error?.status) && error.status >= 400 && error.status < 500
      ? error.status
      : 500;
  if (status === 500) {
    void logError('api', error, { method: req.method, path: req.originalUrl.split('?')[0]! });
  }
  if (res.headersSent) {
    next(error);
    return;
  }
  res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request' });
};
