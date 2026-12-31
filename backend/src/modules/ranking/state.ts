import {
  adminRankingSchema,
  profileSchema,
  type AdminStanding,
  type Profile,
  type PublicRanking,
} from '@pzw/shared';
import { Enrollment, Match, Player, Season } from '../seasons/router.js';
import { rankOf, rankPlayers } from '../seasons/standings.js';
import { readSettings } from '../settings/router.js';

type AdminRanking = Omit<PublicRanking, 'rows'> & { rows: AdminStanding[] };
const formLength = 10;
const recentMatches = 4;

export async function readRanking(): Promise<AdminRanking> {
  const [season, settings] = await Promise.all([
    Season.findOne({ phase: { $in: ['league', 'finals'] } }),
    readSettings(),
  ]);
  const ranks = settings.ranks.map((rank) => rank.short);
  if (!season) return { season: null, finalists: 0, ranks, rows: [] };
  const base = { season: season.name, finalists: season.finalists, ranks };

  // The table is frozen when the league ends, so later edits of a profile no longer change it.
  if (season.phase === 'finals') {
    return adminRankingSchema.parse({
      ...base,
      rows: (season.ranking ?? []).map((row) => ({
        ...row.toObject(),
        id: null,
        rank: settings.ranks.find((rank) => rank.name === row.rank)?.short ?? row.rank,
        form: [],
        kind: row.place <= 4 && row.wins + row.losses >= season.minimumGames ? 'MMR' : 'PKT',
        mmr: null,
        deviation: null,
      })),
    });
  }

  const entries = await Enrollment.find({ seasonId: season._id });
  const [players, matches] = await Promise.all([
    Player.find({ _id: { $in: entries.map((row) => row.playerId) } }),
    Match.find({ seasonId: season._id, winner: { $in: ['A', 'B'] } }, 'winner players number').sort(
      { number: -1 },
    ),
  ]);
  const byId = new Map(players.map((p) => [p.id as string, p]));
  const form = new Map<string, boolean[]>();
  for (const match of matches) {
    for (const p of match.players) {
      const row = form.get(String(p.playerId)) ?? [];
      if (row.length < formLength) row.unshift(p.side === match.winner);
      form.set(String(p.playerId), row);
    }
  }

  const rows = entries.flatMap(({ playerId, points, wins, losses }) => {
    const player = byId.get(String(playerId));
    if (!player) return [];
    const { nick, race, mmr, deviation } = player;
    return [{ id: String(playerId), nick, race, mmr, deviation, points, wins, losses }];
  });

  return adminRankingSchema.parse({
    ...base,
    rows: rankPlayers(rows, season.minimumGames).map(({ row, place, kind }) => ({
      ...row,
      place,
      kind,
      rank: rankOf(row.mmr, settings.ranks)?.short ?? '—',
      form: form.get(row.id) ?? [],
    })),
  });
}

export async function readProfile(id: string): Promise<Profile | null> {
  const [ranking, season] = await Promise.all([readRanking(), Season.findOne({ phase: 'league' })]);
  const player = ranking.rows.find((row) => row.id === id);
  if (!player || !season) return null;
  const matches = await Match.find({
    seasonId: season._id,
    winner: { $in: ['A', 'B'] },
    'players.playerId': id,
  })
    .sort({ number: -1 })
    .limit(recentMatches);

  return profileSchema.parse({
    season: season.name,
    player,
    matches: matches.map((match) => {
      const own = match.players.find((p) => String(p.playerId) === id)!;
      return {
        number: match.number,
        map: match.map.name,
        won: own.side === match.winner,
        points: own.points,
      };
    }),
  });
}
