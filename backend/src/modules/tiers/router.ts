import { Router } from 'express';
import type { Settings } from '@pzw/shared';
import { Player, Season } from '../seasons/router.js';
import { readSettings } from '../settings/router.js';

type Row = { id: string; nick: string; race: string; mmr: number };

// Ranks arrive in descending threshold order. Players below the lowest one get a separate row.
export function groupByRank(players: Row[], ranks: Settings['ranks']) {
  const sorted = [...players].sort((a, b) => b.mmr - a.mmr || a.id.localeCompare(b.id));

  const tiers = ranks.map((rank, i) => ({
    ...rank,
    players: sorted.filter(
      (p) => p.mmr >= rank.threshold && (i === 0 || p.mmr < ranks[i - 1]!.threshold),
    ),
  }));

  const lowest = ranks.at(-1)?.threshold ?? Infinity;
  const unranked = sorted.filter((p) => p.mmr < lowest);
  return unranked.length ? [...tiers, { name: 'Bez rangi', short: '—', players: unranked }] : tiers;
}

// The schema decides what leaves the server. The public one strips ratings and thresholds.
export function tiersRouter(ready: () => boolean, schema: { parse: (value: unknown) => unknown }) {
  const router = Router();

  router.get('/', async (_req, res) => {
    if (!ready()) {
      res.sendStatus(503);
      return;
    }
    const [season, settings, players] = await Promise.all([
      Season.findOne({ phase: { $in: ['league', 'finals'] } }, 'name'),
      readSettings(),
      Player.find({ archivedAt: null }, 'nick race mmr'),
    ]);
    const rows = players.map((p) => ({ id: p.id, nick: p.nick, race: p.race, mmr: p.mmr }));
    res.json(
      schema.parse({ season: season?.name ?? null, tiers: groupByRank(rows, settings.ranks) }),
    );
  });

  return router;
}
