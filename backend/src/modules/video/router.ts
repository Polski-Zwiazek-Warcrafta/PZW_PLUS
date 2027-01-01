import { Router } from 'express';
import type { Video } from '@pzw/shared';
import { createFeed } from './feed.js';

export function videoRouter(latest: () => Promise<Video | null> = createFeed()) {
  const router = Router();

  router.get('/', async (_req, res) => {
    res.json(await latest());
  });

  return router;
}
