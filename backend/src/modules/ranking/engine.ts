import type { Balance, Settings } from '@pzw/shared';

export const BETA = 187.5;
export const MIN_DEVIATION = 80;

export type Side = 'A' | 'B';
export type Rating = { mmr: number; deviation: number };
export type Player = Rating & { id: string };
export type Rules = Pick<Settings, 'win' | 'bonus' | 'loss'>;

// The same ten 3v3 splits, in the same order, as Kalkulacja!D33:F42.
const splits = [
  [0, 1, 2],
  [0, 1, 3],
  [0, 1, 4],
  [0, 1, 5],
  [0, 2, 3],
  [0, 2, 4],
  [0, 2, 5],
  [0, 3, 4],
  [0, 3, 5],
  [0, 4, 5],
];

function sum(values: number[]) {
  return values.reduce((total, value) => total + value, 0);
}

function variance(team: Rating[]) {
  return sum(team.map((p) => p.deviation ** 2));
}

function assertPlayers(players: Player[], size: number) {
  if (players.length !== size || new Set(players.map((p) => p.id)).size !== size)
    throw new RangeError(`Expected ${size} different players`);
  if (players.some((p) => ![p.mmr, p.deviation].every(Number.isFinite)))
    throw new RangeError('Invalid player rating');
  if (players.some((p) => p.deviation < MIN_DEVIATION))
    throw new RangeError('Deviation below minimum');
}

function normalCdf(x: number) {
  if (Math.abs(x) > 8) return x > 0 ? 1 : 0;
  let term = x;
  let total = x;
  for (let n = 3; Math.abs(term) > 1e-17; n += 2) {
    term *= (x * x) / n;
    total += term;
  }
  return 0.5 + (total * Math.exp((-x * x) / 2)) / Math.sqrt(2 * Math.PI);
}

function compare(teamA: Rating[], teamB: Rating[]) {
  const c = Math.sqrt(2 * BETA ** 2 + variance(teamA) + variance(teamB));
  return { c, gap: (sum(teamA.map((p) => p.mmr)) - sum(teamB.map((p) => p.mmr))) / c };
}

/** Chance of team A shown as the balance message, as in Kalkulacja!I29. */
export function winChance(teamA: Rating[], teamB: Rating[]) {
  return normalCdf(compare(teamA, teamB).gap);
}

export function balance(chanceA: number): Balance {
  const chance = Math.max(chanceA, 1 - chanceA);
  if (chance < 0.55) return { level: 'even', side: null };
  return { level: chance < 0.59 ? 'light' : 'heavy', side: chanceA > 0.5 ? 'A' : 'B' };
}

export function balanceMessage(chanceA: number) {
  const { level, side } = balance(chanceA);
  if (!side) return 'Można grać';
  return `Drużyna ${side} – ${level === 'light' ? 'lekka' : 'duża'} przewaga`;
}

/** The bonus rewards only a win against a team whose chance was above 65%. */
export function seasonPoints(chanceA: number, winner: Side, rules: Rules) {
  const rival = winner === 'A' ? 1 - chanceA : chanceA;
  return { win: rival > 0.65 ? rules.bonus : rules.win, loss: rules.loss };
}

/** Sorting by id keeps the result independent of the order in which players were selected. */
export function balanceTeams<T extends Player>(players: T[]) {
  assertPlayers(players, 6);
  const sorted = [...players].sort((a, b) => (a.id < b.id ? -1 : 1));
  let best: { teamA: T[]; teamB: T[] } | undefined;
  let smallest = Infinity;
  for (const split of splits) {
    const teamA = sorted.filter((_, i) => split.includes(i));
    const teamB = sorted.filter((_, i) => !split.includes(i));
    const difference = Math.abs(sum(teamA.map((p) => p.mmr)) - sum(teamB.map((p) => p.mmr)));
    if (difference < smallest - 1e-9) {
      smallest = difference;
      best = { teamA, teamB };
    }
  }
  return best!;
}

/** Uses the sides set by the streamer, as long as they describe exactly these six players. */
export function arrangeTeams<T extends Player>(players: T[], order: string[]) {
  const automatic = balanceTeams(players);
  const chosen = order.flatMap((id) => players.find((p) => p.id === id) ?? []);
  if (new Set(chosen).size !== 6) return { ...automatic, manual: false };
  const teamA = chosen.slice(0, 3);
  const shared = teamA.filter((p) => automatic.teamA.includes(p)).length;
  // The same split with swapped sides is still the automatic one.
  return { teamA, teamB: chosen.slice(3), manual: shared !== 0 && shared !== 3 };
}

/** Rates all six players from one state before the match. See docs/silnik-rankingowy.md. */
export function rateMatch(teamA: Player[], teamB: Player[], winner: Side, rules: Rules) {
  assertPlayers(teamA, 3);
  assertPlayers(teamB, 3);
  assertPlayers([...teamA, ...teamB], 6);
  const { c, gap } = compare(teamA, teamB);
  const expectedA = 1 / (1 + Math.exp(-gap));
  const points = seasonPoints(winChance(teamA, teamB), winner, rules);

  function rate(team: Player[], side: Side) {
    const won = side === winner;
    const expected = side === 'A' ? expectedA : 1 - expectedA;
    const surprise = (won ? 1 : 0) - expected;
    const shrink = (Math.sqrt(variance(team)) / c) * expected * (1 - expected);
    return team.map(({ id, mmr, deviation }) => ({
      playerId: id,
      side,
      points: won ? points.win : points.loss,
      before: { mmr, deviation },
      after: {
        mmr: mmr + (deviation ** 2 / c) * surprise,
        deviation: Math.max(
          deviation * Math.sqrt(1 - (deviation / c) ** 2 * shrink),
          MIN_DEVIATION,
        ),
      },
    }));
  }

  return [...rate(teamA, 'A'), ...rate(teamB, 'B')];
}
