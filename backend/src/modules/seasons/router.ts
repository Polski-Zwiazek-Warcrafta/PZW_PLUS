import { Router } from 'express';
import { model } from 'mongoose';
import { createSeasonSchema, activeSeasonSchema, seasonPanelSchema } from '@pzw/shared';
import { seasonSchema, enrollmentSchema, matchSchema } from '../league/schemas.js';

export const Season = model('Season', seasonSchema);

const Enrollment = model('Enrollment', enrollmentSchema);
const Match = model('Match', matchSchema);

export function publicSeasonRouter(ready: () => boolean) {
  const router = Router();

  router.get('/', async (_req, res) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    const current = await Season.findOne({ phase: { $in: ['league', 'finals'] } }, 'name');
    res.json(current ? { name: current.name } : null);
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
      Season.find({ phase: 'closed' }, 'name').sort({ updatedAt: -1 }),
    ]);

    const [players, matches] = active
      ? await Promise.all([
          Enrollment.countDocuments({ seasonId: active._id }),
          Match.countDocuments({ seasonId: active._id, winner: { $in: ['A', 'B'] } }),
        ])
      : [0, 0];

    res.json(
      seasonPanelSchema.parse({
        players,
        matches,
        closed: closed.map((row) => ({ id: row.id, name: row.name })),
        active: active ? activeSummary(active) : null,
      }),
    );
  });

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
