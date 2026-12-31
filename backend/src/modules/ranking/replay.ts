import { rateMatch, type Rating, type Rules, type Side } from './engine.js';

type Entry = { playerId: string; side: Side; points: number; before: Rating; after: Rating };
export type LedgerMatch = {
  id: string;
  order: number;
  seasonId: string;
  rules: Rules;
  winner: Side | null;
  players: Entry[];
};
export type LedgerEdit = { order: number; playerId: string; before: Rating; after: Rating };
export type Totals = {
  seasonId: string;
  playerId: string;
  points: number;
  wins: number;
  losses: number;
};

function rated(match: LedgerMatch, winner: Side | null, players: Entry[]): Entry[] {
  if (!winner) return players.map((p) => ({ ...p, points: 0, after: { ...p.before } }));

  const [teamA, teamB] = (['A', 'B'] as const).map((side) =>
    players.filter((p) => p.side === side).map((p) => ({ id: p.playerId, ...p.before })),
  ) as [Parameters<typeof rateMatch>[0], Parameters<typeof rateMatch>[1]];

  const results = new Map(
    rateMatch(teamA, teamB, winner, match.rules).map((row) => [row.playerId, row]),
  );
  return players.map((p) => {
    const { points, after } = results.get(p.playerId)!;
    return { ...p, points, after };
  });
}

/**
 * Sets or clears one result and recalculates everything that depends on it, in the original order.
 * Matches without any affected player keep their values. A later manual edit still wins for the
 * fields it changed, because the streamer entered that exact value.
 */
export function replay(
  target: LedgerMatch,
  winner: Side | null,
  matches: LedgerMatch[] = [],
  edits: LedgerEdit[] = [],
) {
  const ratings = new Map<string, Rating>();
  const changed: LedgerMatch[] = [];
  const totals = new Map<string, Totals>();

  function count(match: LedgerMatch, sign: 1 | -1) {
    if (!match.winner) return;
    for (const p of match.players) {
      const key = match.seasonId + ':' + p.playerId;
      const row = totals.get(key) ?? {
        seasonId: match.seasonId,
        playerId: p.playerId,
        points: 0,
        wins: 0,
        losses: 0,
      };
      row.points += sign * p.points;
      row[p.side === match.winner ? 'wins' : 'losses'] += sign;
      totals.set(key, row);
    }
  }

  function settle(match: LedgerMatch, result: Side | null) {
    const players = rated(
      match,
      result,
      match.players.map((p) => ({ ...p, before: ratings.get(p.playerId) ?? p.before })),
    );
    const next = { ...match, winner: result, players };
    count(match, -1);
    count(next, 1);
    changed.push(next);
    for (const p of players) ratings.set(p.playerId, p.after);
  }

  settle(target, winner);

  const events = [
    ...matches.map((match) => ({ order: match.order, match })),
    ...edits.map((edit) => ({ order: edit.order, edit })),
  ]
    .filter((event) => event.order > target.order)
    .sort((a, b) => a.order - b.order);
  for (const event of events) {
    if ('match' in event) {
      if (event.match.players.some((p) => ratings.has(p.playerId))) {
        settle(event.match, event.match.winner);
      }
      continue;
    }
    const { playerId, before, after } = event.edit;
    const current = ratings.get(playerId);
    if (!current) continue;
    ratings.set(playerId, {
      mmr: before.mmr === after.mmr ? current.mmr : after.mmr,
      deviation: before.deviation === after.deviation ? current.deviation : after.deviation,
    });
  }

  return { matches: changed, ratings, totals: [...totals.values()] };
}
