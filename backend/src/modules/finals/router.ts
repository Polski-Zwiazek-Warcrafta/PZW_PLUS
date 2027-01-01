import { Router } from 'express';
import {
  finalsMapSchema,
  finalsResultSchema,
  finalsTeamsSchema,
  publicFinalsSchema,
} from '@pzw/shared';
import { Refusal, requireId, requireReady, respond } from '../../middleware/change.js';
import { readFinals, saveMap, saveResult, saveTeams } from './state.js';

export function publicFinalsRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(publicFinalsSchema.parse(await readFinals()));
  });

  return router;
}

export function finalsRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(await readFinals());
  });

  router.put('/teams', (req, res) =>
    respond(
      res,
      async () => {
        const parsed = finalsTeamsSchema.safeParse(req.body);
        if (!parsed.success) throw new Refusal(400, 'invalid_teams');
        await saveTeams(parsed.data);
      },
      readFinals,
    ),
  );

  router.put('/matches/:id/winner', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const parsed = finalsResultSchema.safeParse(req.body);
        if (!parsed.success) throw new Refusal(400, 'invalid_winner');
        await saveResult(String(req.params.id), parsed.data);
      },
      readFinals,
    ),
  );

  router.put('/matches/:id/map', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const parsed = finalsMapSchema.safeParse(req.body);
        if (!parsed.success) throw new Refusal(400, 'invalid_map');
        await saveMap(String(req.params.id), parsed.data.map);
      },
      readFinals,
    ),
  );

  return router;
}
