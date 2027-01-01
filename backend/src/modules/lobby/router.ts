import { Router } from 'express';
import {
  approvalSchema,
  linkInputSchema,
  playerInputSchema,
  publicLobbySchema,
  orderSchema,
  selectionSchema,
  signupInputSchema,
  winnerSchema,
  type PlayerInput,
} from '@pzw/shared';
import { commit, drop, put, type Write } from '../../db/journal.js';
import { Refusal, requireId, requireReady, respond } from '../../middleware/change.js';
import { Account, Reservation, Round, Signup } from '../league/models.js';
import { youtubeChat } from '../integrations/youtube.js';
import { recordResult } from '../matches/state.js';
import { editPlayer } from '../players/state.js';
import { Player } from '../seasons/router.js';
import {
  acceptAdvantage,
  addLobby,
  approveSquad,
  cancelEditing,
  editSquad,
  refuseWhileEditing,
  removeLobby,
  orderSquad,
  selectPlayer,
} from './squads.js';
import { accountUrl, currentRound, readLobby, readQueuePlayers } from './state.js';
import { drawMap, readRoundImage, readWheel, refillWheel } from './wheel.js';

function parse<T>(
  schema: { safeParse: (body: unknown) => { success: true; data: T } | { success: false } },
  body: unknown,
  reason: string,
) {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw new Refusal(400, reason);
  return parsed.data;
}

async function leagueRound() {
  const { season, round } = await currentRound();
  if (season?.phase !== 'league') throw new Refusal(409, 'no_league_season');
  return { season, round };
}

async function closedRound() {
  const { round } = await leagueRound();
  if (!round) throw new Refusal(404, 'missing_signup');
  if (!round.closedAt) throw new Refusal(409, 'listening');
  return round;
}

// Signups added by hand before the first round belong to round one, created as already closed.
async function manualRound() {
  const { season, round } = await leagueRound();
  if (round && !round.closedAt) throw new Refusal(409, 'listening');
  return round ?? new Round({ seasonId: season._id, sequence: 1, closedAt: new Date() });
}

type SignupDoc = NonNullable<Awaited<ReturnType<typeof Signup.findOne>>>;

// One player may own any number of accounts. Manual signups have none.
async function linkAccount(signup: SignupDoc, playerId: SignupDoc['_id']): Promise<Write[]> {
  if (!signup.externalId || signup.platform === 'manual') return [];
  const handle = signup.handle ?? signup.nick;
  const account = new Account({
    playerId,
    platform: signup.platform,
    externalId: signup.externalId,
    handle,
    url: accountUrl(signup.platform, signup.externalId, handle),
  });
  return [await put(account)];
}

async function linkPlayer(signupId: string, playerId: string) {
  await closedRound();
  const [signup, player] = await Promise.all([
    Signup.findOne({ _id: signupId, consumedAt: null }),
    Player.findOne({ _id: playerId, archivedAt: null }),
  ]);
  if (!signup) throw new Refusal(404, 'missing_signup');
  if (!player) throw new Refusal(404, 'missing_player');
  if (signup.playerId) throw new Refusal(409, 'conflict');

  const writes = await linkAccount(signup, player._id);
  // A player keeps one signup per round, so the one from another account absorbs this one.
  if (await Signup.findOne({ roundId: signup.roundId, playerId: player._id })) {
    writes.push(drop(signup));
  } else {
    signup.playerId = player._id;
    writes.push(await put(signup));
  }
  await commit(writes);
}

async function savePlayer(signupId: string, input: PlayerInput, actorId: string) {
  await closedRound();
  const signup = await Signup.findOne({ _id: signupId, consumedAt: null });
  if (!signup) throw new Refusal(404, 'missing_signup');

  if (signup.playerId) {
    const player = await Player.findById(signup.playerId);
    if (!player) throw new Refusal(404, 'missing_player');
    await commit(await editPlayer(player, input, actorId));
    return;
  }

  const player = new Player(input);
  const writes = [await put(player), ...(await linkAccount(signup, player._id))];
  signup.playerId = player._id;
  writes.push(await put(signup));
  await commit(writes);
}

export function publicLobbyRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(publicLobbySchema.parse(await readLobby()));
  });

  router.get('/rounds/:id/map', requireId, async (req, res) => {
    const image = await readRoundImage(String(req.params.id));
    if (!image) {
      res.sendStatus(404);
      return;
    }
    // The address changes with every draw, so the picture can stay in the browser.
    res.set('Cache-Control', 'public, max-age=86400').type('image/jpeg').send(image);
  });

  return router;
}

export function lobbyRouter(ready: () => boolean) {
  const router = Router();
  router.use(requireReady(ready));

  router.get('/', async (_req, res) => {
    res.json(await readLobby());
  });

  router.get('/players', async (_req, res) => {
    res.json(await readQueuePlayers());
  });

  router.post('/start', (_req, res) =>
    respond(
      res,
      async () => {
        const { season, round } = await leagueRound();
        if (round && !round.closedAt) throw new Refusal(409, 'listening');
        await refuseWhileEditing();
        await Round.create({ seasonId: season._id, sequence: (round?.sequence ?? 0) + 1 });
        youtubeChat.wake();
      },
      readLobby,
    ),
  );

  router.post('/close', (_req, res) =>
    respond(
      res,
      async () => {
        const { round } = await currentRound();
        const result = round
          ? await Round.updateOne(
              { _id: round._id, closedAt: null },
              { $set: { closedAt: new Date() } },
            )
          : null;
        if (!result?.modifiedCount) throw new Refusal(409, 'not_listening');
      },
      readLobby,
    ),
  );

  router.post('/signups', (req, res) =>
    respond(
      res,
      async () => {
        const input = parse(signupInputSchema, req.body, 'invalid_signup');
        const round = await manualRound();
        const existing =
          'playerId' in input
            ? await Player.findOne({ _id: input.playerId, archivedAt: null })
            : null;
        if ('playerId' in input && !existing) throw new Refusal(404, 'missing_player');
        const player = existing ?? new Player('player' in input ? input.player : {});
        const signup = { roundId: round._id, playerId: player._id };
        if (await Signup.findOne(signup)) throw new Refusal(409, 'duplicate');

        const writes = [
          await put(new Signup({ ...signup, platform: 'manual', nick: player.nick })),
        ];
        if (!existing) writes.unshift(await put(player));
        if (round.isNew) writes.unshift(await put(round));
        await commit(writes);
      },
      readLobby,
    ),
  );

  router.put('/signups/:id/player', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const input = parse(playerInputSchema, req.body, 'invalid_player');
        await savePlayer(String(req.params.id), input, res.locals.ownerId);
      },
      readLobby,
    ),
  );

  router.put('/signups/:id/link', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const { playerId } = parse(linkInputSchema, req.body, 'invalid_player');
        await linkPlayer(String(req.params.id), playerId);
      },
      readLobby,
    ),
  );

  router.delete('/signups/:id', requireId, (req, res) =>
    respond(
      res,
      async () => {
        const round = await closedRound();
        const signup = await Signup.findOne({
          _id: req.params.id,
          roundId: round._id,
          consumedAt: null,
        });
        if (!signup) throw new Refusal(404, 'missing_signup');
        if (signup.playerId && (await Reservation.findOne({ playerId: signup.playerId }))) {
          throw new Refusal(409, 'taken');
        }
        await commit([drop(signup)]);
      },
      readLobby,
    ),
  );

  router.delete('/signups', (_req, res) =>
    respond(
      res,
      async () => {
        const round = await closedRound();
        await refuseWhileEditing();
        await Signup.deleteMany({ roundId: round._id, consumedAt: null });
      },
      readLobby,
    ),
  );

  router.get('/wheel', async (_req, res) => {
    res.json(await readWheel());
  });

  router.post('/wheel', (_req, res) => respond(res, () => drawMap(), readLobby));

  router.delete('/wheel', (_req, res) => respond(res, refillWheel, readLobby));

  router.post('/lobbies', (_req, res) => respond(res, addLobby, readLobby));

  // Every action below concerns one lobby and answers with the state of all of them.
  function action(
    path: string,
    method: 'post' | 'put' | 'delete',
    change: (id: string, body: unknown, actorId: string) => Promise<void>,
  ) {
    router[method]('/lobbies/:id' + path, requireId, (req, res) =>
      respond(res, () => change(String(req.params.id), req.body, res.locals.ownerId), readLobby),
    );
  }

  action('/selection', 'put', (id, body) =>
    selectPlayer(id, parse(selectionSchema, body, 'invalid_selection')),
  );

  action('/order', 'put', (id, body) => orderSquad(id, parse(orderSchema, body, 'invalid_order')));

  action('/approve', 'post', (id, body) =>
    approveSquad(id, parse(approvalSchema, body, 'invalid_approval').accept),
  );

  action('/edit', 'post', editSquad);
  action('/edit', 'delete', cancelEditing);
  action('/accept', 'post', acceptAdvantage);

  action('/result', 'post', (id, body, actorId) =>
    recordResult(id, parse(winnerSchema, body, 'invalid_winner').winner, actorId),
  );

  action('', 'delete', removeLobby);

  return router;
}
