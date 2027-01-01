import { lobbyRouter, publicLobbyRouter } from './modules/lobby/router.js';
import { signupsOpen } from './modules/lobby/state.js';
import { tiersRouter } from './modules/tiers/router.js';
import { mapsRouter } from './modules/maps/router.js';
import { readSettings, settingsRouter } from './modules/settings/router.js';
import { publicSeasonRouter, seasonRouter } from './modules/seasons/router.js';
import { authRouter } from './modules/auth/router.js';
import { integrationsRouter } from './modules/integrations/router.js';
import { matchesRouter, publicMatchesRouter } from './modules/matches/router.js';
import { playersRouter } from './modules/players/router.js';
import { finalsRouter, publicFinalsRouter } from './modules/finals/router.js';
import { statsRouter } from './modules/stats/router.js';
import { videoRouter } from './modules/video/router.js';
import { rankingRouter } from './modules/ranking/router.js';
import {
  adminRankingSchema,
  adminTiersSchema,
  publicRankingSchema,
  publicTiersSchema,
  type Credentials,
} from '@pzw/shared';
import express from 'express';
import { createServer } from 'node:http';
import { healthRouter } from './modules/health/router.js';
import { announce, openLive, topicOf } from './live.js';
import { handleError } from './middleware/error.js';
import { siteRouter } from './site.js';

export function createApp(
  isDatabaseReady: () => boolean,
  admin?: Credentials,
  secureCookies = false,
  isListening: () => Promise<boolean> = signupsOpen,
  site?: string,
) {
  const app = express();
  app.disable('x-powered-by');

  // The proxy on the same machine passes the real address, which the login limit depends on.
  // Passenger connects through a local socket file, which has no address at all.
  app.set('trust proxy', (address?: string) => !address || /^(::ffff:)?127\.|^::1$/.test(address));

  app.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      ...(secureCookies ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
    });
    next();
  });

  app.use('/api', healthRouter(isDatabaseReady));
  app.use('/api/auth', express.json({ limit: '10kb' }));
  app.use('/api', authRouter(admin, secureCookies));
  // Larger bodies are read only after the session was checked.
  app.use('/api/admin/maps', express.json({ limit: '1mb' }));
  app.use('/api/admin/settings', express.json({ limit: '6mb' }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/community', async (_req, res) => {
    if (!isDatabaseReady()) {
      res.sendStatus(503);
      return;
    }
    res.json((await readSettings()).links);
  });

  // While signups are open the only write allowed to the streamer is closing them.
  app.use('/api/admin', async (req, res, next) => {
    const allowed = ['GET', 'HEAD'].includes(req.method) || req.path === '/lobby/close';
    if (allowed || !isDatabaseReady() || !(await isListening())) {
      next();
      return;
    }
    res.status(409).json({ error: 'listening' });
  });

  app.use('/api/admin', (req, res, next) => {
    const topic = topicOf(req.path);
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.on('finish', () => {
        if (res.statusCode < 400) announce(topic);
      });
    }
    next();
  });

  app.use('/api/lobby', publicLobbyRouter(isDatabaseReady));
  app.use('/api/admin/lobby', lobbyRouter(isDatabaseReady));
  app.use('/api/admin/players', playersRouter(isDatabaseReady));
  app.use('/api/matches', publicMatchesRouter(isDatabaseReady));
  app.use('/api/admin/matches', matchesRouter(isDatabaseReady));
  app.use('/api/admin/integrations', integrationsRouter(isDatabaseReady));
  app.use('/api/ranking', rankingRouter(isDatabaseReady, publicRankingSchema));
  app.use('/api/admin/ranking', rankingRouter(isDatabaseReady, adminRankingSchema));
  app.use('/api/finals', publicFinalsRouter(isDatabaseReady));
  app.use('/api/admin/finals', finalsRouter(isDatabaseReady));
  app.use('/api/stats', statsRouter(isDatabaseReady));
  app.use('/api/video', videoRouter());
  app.use('/api/seasons', publicSeasonRouter(isDatabaseReady));
  app.use('/api/tiers', tiersRouter(isDatabaseReady, publicTiersSchema));
  app.use('/api/admin/tiers', tiersRouter(isDatabaseReady, adminTiersSchema));
  app.use('/api/admin/settings', settingsRouter(isDatabaseReady));
  app.use('/api/admin/maps', mapsRouter(isDatabaseReady));
  app.use('/api/admin/seasons', seasonRouter(isDatabaseReady));

  if (site) app.use(siteRouter(site));

  app.use((_req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(handleError);
  const server = createServer(app);
  openLive(server);
  return server;
}
