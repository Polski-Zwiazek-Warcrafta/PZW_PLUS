import { Router } from 'express';
import { requireId, requireReady } from '../../middleware/change.js';
import { readProfile, readRanking } from './state.js';

// The schema decides what leaves the server. The public one strips ratings.
export function rankingRouter(
  ready: () => boolean,
  schema: { parse: (value: unknown) => unknown },
) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(schema.parse(await readRanking()));
  });

  router.get('/players/:id', requireId, async (req, res) => {
    const profile = await readProfile(String(req.params.id));
    if (profile) res.json(profile);
    else res.sendStatus(404);
  });

  return router;
}
