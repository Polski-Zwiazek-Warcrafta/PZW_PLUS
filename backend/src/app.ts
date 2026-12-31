import { mapsRouter } from './modules/maps/router.js';
import { readSettings, settingsRouter } from './modules/settings/router.js';
import { publicSeasonRouter, seasonRouter } from './modules/seasons/router.js';
import { authRouter } from './modules/auth/router.js';
import { listChannels } from './modules/integrations/schema.js';
import { channelsSchema, type Credentials } from '@pzw/shared';
import express from 'express';
import { createServer } from 'node:http';
import { healthRouter } from './modules/health/router.js';
import { handleError } from './middleware/error.js';

export function createApp(
  isDatabaseReady: () => boolean,
  admin?: Credentials,
  secureCookies = false,
  readChannels: (ownerId: string) => Promise<unknown> = listChannels,
) {
  const app = express();
  app.disable('x-powered-by');

  app.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.use('/api/admin/maps', express.json({ limit: '1mb' }));
  app.use('/api/admin/settings', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', healthRouter(isDatabaseReady));
  app.use('/api', authRouter(admin, secureCookies));

  app.get('/api/community', async (_req, res) => {
    if (!isDatabaseReady()) {
      res.sendStatus(503);
      return;
    }
    res.json((await readSettings()).links);
  });

  app.use('/api/seasons', publicSeasonRouter(isDatabaseReady));
  app.use('/api/admin/settings', settingsRouter(isDatabaseReady));
  app.use('/api/admin/maps', mapsRouter(isDatabaseReady));
  app.use('/api/admin/seasons', seasonRouter(isDatabaseReady));

  app.get('/api/admin/integrations', async (_req, res) => {
    if (!isDatabaseReady()) {
      res.sendStatus(503);
      return;
    }
    res.json(channelsSchema.parse(await readChannels(res.locals.ownerId)));
  });

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(handleError);
  return createServer(app);
}
