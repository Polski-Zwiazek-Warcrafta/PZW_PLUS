import { raceSchema, statsSchema, type RaceStats, type Stats, type StatsScope } from '@pzw/shared';
import { Enrollment, Match, Player, Season } from '../seasons/router.js';
import { rankPlayers } from '../seasons/standings.js';
import { readSettings } from '../settings/router.js';
import { groupByRank } from '../tiers/router.js';

type Played = {
  winner?: string | null;
  players: { playerId: unknown; race: string; side: string }[];
};

/**
 * Players count under the race from their profile, results under the race from the match.
 * Every participant counts separately, so two Orcs in a winning team give two wins.
 */
export function raceStats(players: { id: string; race: string }[], matches: Played[]): RaceStats[] {
  const ids = new Set(players.map((p) => p.id));
  const starts = matches.flatMap((match) =>
    match.players
      .filter((p) => ids.has(String(p.playerId)))
      .map((p) => ({ race: p.race, won: p.side === match.winner })),
  );
  return raceSchema.options.map((race) => {
    const own = starts.filter((row) => row.race === race);
    const wins = own.filter((row) => row.won).length;
    return {
      race,
      players: players.filter((p) => p.race === race).length,
      winRatio: own.length ? Math.round((100 * wins) / own.length) : null,
    };
  });
}

/** Expects the newest match first. A renamed map keeps one row under its latest name. */
export function mapStats(matches: { map: { mapId: unknown; name: string } }[]) {
  const names = new Map<string, string>();
  const counts = new Map<string, number>();
  for (const { map } of matches) {
    const id = String(map.mapId);
    const name = names.get(id) ?? map.name;
    names.set(id, name);
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return [...counts]
    .map(([name, count]) => ({ name, matches: count }))
    .sort((a, b) => b.matches - a.matches || a.name.localeCompare(b.name, 'pl'));
}

export async function readStats(scope: StatsScope): Promise<Stats> {
  const [seasons, settings] = await Promise.all([
    Season.find(
      { phase: { $in: ['league', 'finals', 'closed'] } },
      'name phase finalists minimumGames',
    ).sort({
      createdAt: -1,
    }),
    readSettings(),
  ]);
  const active = seasons.find((season) => season.phase !== 'closed');
  const chosen = scope === 'all' ? seasons : active ? [active] : [];
  const seasonId = { $in: chosen.map((season) => season._id) };

  const [entries, matches] = await Promise.all([
    Enrollment.find({ seasonId }),
    Match.find(
      { seasonId, winner: { $in: ['A', 'B'] } },
      'winner players playedAt map.mapId map.name',
    ).sort({ playedAt: -1 }),
  ]);
  const profiles = await Player.find(
    { _id: { $in: entries.map((row) => row.playerId) } },
    'nick race mmr',
  );
  const players = profiles.map(({ id, nick, race, mmr }) => {
    const own = entries.filter((row) => String(row.playerId) === id);
    return {
      id: id as string,
      nick,
      race,
      mmr,
      points: own.reduce((sum, row) => sum + row.points, 0),
      wins: own.reduce((sum, row) => sum + row.wins, 0),
      losses: own.reduce((sum, row) => sum + row.losses, 0),
    };
  });

  const { finalists: top = 0, minimumGames = 0 } = active ?? seasons[0] ?? {};
  // The same order as in the ranking: up to four places for the rating, the rest for points.
  const best = rankPlayers(players, minimumGames)
    .slice(0, top)
    .map(({ row }) => row);

  return statsSchema.parse({
    season: active?.name ?? null,
    players: players.length,
    matches: matches.length,
    top,
    everyone: raceStats(players, matches),
    best: raceStats(best, matches),
    maps: mapStats(matches),
    ranks: groupByRank(players, settings.ranks).map((tier) => ({
      name: tier.name,
      short: tier.short,
      players: tier.players.length,
    })),
  });
}
