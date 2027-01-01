import { readSettings } from '../settings/router.js';
import { readResult } from '../finals/state.js';
import { freezeStandings } from './standings.js';
import { archiveSchema, seasonActionSchema } from '@pzw/shared';
import { playerSchema } from '../league/schemas.js';
import { exclusive } from '../../db/journal.js';
import { Lobby, Reservation } from '../league/models.js';
import { Router, type Request, type Response } from 'express';
import { model } from 'mongoose';
import { createSeasonSchema, activeSeasonSchema, seasonPanelSchema } from '@pzw/shared';
import { seasonSchema, enrollmentSchema, matchSchema } from '../league/schemas.js';

export const Season = model('Season', seasonSchema);

export const Player = model('Player', playerSchema);
export const Enrollment = model('Enrollment', enrollmentSchema);
export const Match = model('Match', matchSchema);

export function publicSeasonRouter(ready: () => boolean) {
  const router = Router();

  router.get('/active', async (_req, res) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    const current = await Season.findOne({ phase: { $in: ['league', 'finals'] } }, 'name');
    res.json(current ? { name: current.name } : null);
  });

  router.get('/archive', async (_req, res) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    const rows = await Season.find({ phase: 'closed' }, 'name result ranking minimumGames').sort({
      updatedAt: -1,
    });

    res.json(
      archiveSchema.parse(
        rows.map((s) => ({
          id: s.id,
          name: s.name,
          result: s.toObject().result,
          minimumGames: s.minimumGames,
          ranking: s.ranking ?? [],
        })),
      ),
    );
  });

  return router;
}

function activeSummary(season: InstanceType<typeof Season>) {
  return activeSeasonSchema.parse({
    id: season.id,
    name: season.name,
    phase: season.phase,
    finalists: season.finalists,
    minimumGames: season.minimumGames,
  });
}

export function seasonRouter(ready: () => boolean) {
  const router = Router();

  router.use((_req, res, next) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    next();
  });

  router.get('/', async (_req, res) => {
    const [active, closed] = await Promise.all([
      Season.findOne({ phase: { $in: ['league', 'finals'] } }),
      Season.find({ phase: 'closed' }, 'name result').sort({ updatedAt: -1 }),
    ]);

    const [players, matches] = active
      ? await Promise.all([
          Enrollment.distinct('playerId', { seasonId: active._id }).then((ids) => ids.length),
          Match.countDocuments({ seasonId: active._id, winner: { $in: ['A', 'B'] } }),
        ])
      : [0, 0];

    res.json(
      seasonPanelSchema.parse({
        players,
        matches,
        closed: closed.map((row) => ({
          id: row.id,
          name: row.name,
          result: row.toObject().result,
        })),
        active: active ? activeSummary(active) : null,
      }),
    );
  });

  // Shares the queue with lobby and result changes, so a phase never changes in the middle of one.
  router.post('/:id', (req, res) => exclusive(() => changePhase(req, res)));

  async function changePhase(req: Request<{ id: string }>, res: Response) {
    const id = req.params.id;
    const parsed = seasonActionSchema.safeParse(req.body);
    if (!/^[a-f0-9]{24}$/.test(id) || !parsed.success) {
      res.status(400).json({ error: 'invalid_action' });
      return;
    }
    const action = parsed.data;
    const season = await Season.findOne({
      _id: id,
      phase: { $in: ['league', 'finals', 'closed'] },
    });
    if (!season) {
      res.sendStatus(404);
      return;
    }
    const filter = { _id: id, phase: season.phase };
    const activeLobbies = { state: { $in: ['draft', 'playing'] as ('draft' | 'playing')[] } };
    let update;
    if (action.action === 'delete') {
      if (action.name !== season.name) {
        res.status(400).json({ error: 'wrong_name' });
        return;
      }
      // Tombstone keeps the rating ledger intact and excludes the season from active and historical queries.
      update = { phase: 'deleted', deletedAt: new Date() };
    } else if (action.action === 'close') {
      if (season.phase !== 'finals') {
        res.sendStatus(409);
        return;
      }
      const result = await readResult(id);
      if (!result) {
        res.status(409).json({ error: 'unfinished_finals' });
        return;
      }
      update = { phase: 'closed', result };
    } else {
      if (season.phase !== 'league') {
        res.sendStatus(409);
        return;
      }
      if (await Lobby.exists(activeLobbies)) {
        res.status(409).json({ error: 'active_lobbies' });
        return;
      }
      const entries = await Enrollment.find({ seasonId: id });
      const ids = [...new Set(entries.map((row) => String(row.playerId)))];
      if (ids.length < season.finalists) {
        res.status(409).json({ error: 'too_few_players' });
        return;
      }
      const players = await Player.find({ _id: { $in: ids } });
      const byId = new Map(players.map((p) => [String(p._id), p]));
      if (byId.size !== entries.length) {
        res.status(409).json({ error: 'invalid_roster' });
        return;
      }
      const rules = await readSettings();
      const ranking = freezeStandings(
        entries.map((row) => {
          const p = byId.get(String(row.playerId))!;
          return {
            id: String(p._id),
            nick: p.nick,
            race: p.race,
            mmr: p.mmr,
            points: row.points,
            wins: row.wins,
            losses: row.losses,
          };
        }),
        season.minimumGames,
        rules.ranks,
      );
      update = { phase: 'finals', ranking, rulesVersion: rules.version };
    }
    const changed = await Season.updateOne(filter, { $set: update }, { runValidators: true });
    if (!changed.modifiedCount) {
      res.sendStatus(409);
      return;
    }
    if (action.action === 'delete' && season.phase === 'league') {
      await Lobby.updateMany(activeLobbies, { $set: { state: 'cancelled' } });
      await Reservation.deleteMany({});
    }
    res.json({ ok: true });
  }

  router.post('/', async (req, res) => {
    const parsed = createSeasonSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'invalid_season' });
      return;
    }
    // autoIndex is disabled. Install the unique active-slot constraint before any insert.
    await Season.createIndexes();
    try {
      const season = await Season.create({
        ...parsed.data,
        phase: 'league',
      });
      res.status(201).json(activeSummary(season));
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
      res.status(409).json({ error: 'active_season' });
    }
  });

  return router;
}
