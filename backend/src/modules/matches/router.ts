import { Router } from 'express';
import { publicMatchListSchema, winnerSchema } from '@pzw/shared';
import { Refusal, requireId, requireReady, respond } from '../../middleware/change.js';
import { changeWinner, readMatches, removeMatch } from './state.js';

export function publicMatchesRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(publicMatchListSchema.parse(await readMatches()));
  });

  return router;
}

export function matchesRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(await readMatches());
  });

  router.put('/:id/winner', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const parsed = winnerSchema.safeParse(req.body);
        if (!parsed.success) throw new Refusal(400, 'invalid_winner');
        await changeWinner(String(req.params.id), parsed.data.winner, res.locals.ownerId);
      },
      readMatches,
    ),
  );

  router.delete('/:id', requireId, (req, res) =>
    respond(res, () => removeMatch(String(req.params.id), res.locals.ownerId), readMatches),
  );

  router.delete('/:id/winner', requireId, (req, res) =>
    respond(res, () => changeWinner(String(req.params.id), null, res.locals.ownerId), readMatches),
  );

  return router;
}
