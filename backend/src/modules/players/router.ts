import { Router } from 'express';
import { playerInputSchema, type PlayerInput } from '@pzw/shared';
import { commit, put } from '../../db/journal.js';
import { Refusal, requireId, requireReady, respond } from '../../middleware/change.js';
import { Player } from '../seasons/router.js';
import { editPlayer, readChanges, readPlayers, removePlayer, unlinkAccount } from './state.js';

function parse(body: unknown): PlayerInput {
  const parsed = playerInputSchema.safeParse(body);
  if (!parsed.success) throw new Refusal(400, 'invalid_player');
  return parsed.data;
}

export function playersRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(await readPlayers());
  });

  router.post('/', (req, res) =>
    respond(
      res,
      async () => {
        await commit([await put(new Player(parse(req.body)))]);
      },
      readPlayers,
    ),
  );

  router.put('/:id', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const input = parse(req.body);
        const player = await Player.findOne({ _id: req.params.id, archivedAt: null });
        if (!player) throw new Refusal(404, 'missing_player');
        await commit(await editPlayer(player, input, res.locals.ownerId));
      },
      readPlayers,
    ),
  );

  router.delete('/:id', requireId, (req, res) =>
    respond(res, () => removePlayer(String(req.params.id)), readPlayers),
  );

  router.delete('/:id/accounts/:account', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const account = String(req.params.account);
        if (!/^[a-f0-9]{24}$/.test(account)) throw new Refusal(400, 'invalid_account');
        await unlinkAccount(String(req.params.id), account);
      },
      readPlayers,
    ),
  );

  router.get('/:id/changes', requireId, async (req, res) => {
    res.json(await readChanges(String(req.params.id)));
  });

  return router;
}
