import express from 'express';
import { createServer } from 'node:http';
import { healthRouter } from './modules/health/router.js';
import { handleError } from './middleware/error.js';

export function createApp(isDatabaseReady: () => boolean) {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.use(express.json({ limit: '100kb' }));
  app.use('/api', healthRouter(isDatabaseReady));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(handleError);
  return createServer(app);
}
