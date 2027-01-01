import { Types } from 'mongoose';
import type { Side } from '@pzw/shared';

// Teams are numbered by their position in the tournament, so renaming one never touches results.
export type Game = {
  _id: Types.ObjectId;
  a: number;
  b: number;
  winner?: Side | null | undefined;
  map?: { mapId: Types.ObjectId; name: string } | null | undefined;
};
export type Round = { teams: number[]; slots: number; matches: Game[] };
export type Bracket = { rounds: Round[]; final: Game[] };

const finalists = 2;
const winsNeeded = 3;
const longestFinal = 5;

function game(a: number, b: number): Game {
  return { _id: new Types.ObjectId(), a, b };
}

/** Everyone plays everyone once. The circle method spreads the matches of each team evenly. */
export function createRound(teams: number[], slots: number): Round {
  const circle: (number | null)[] = teams.length % 2 ? [...teams, null] : [...teams];
  const matches: Game[] = [];
  for (let turn = 1; turn < circle.length; turn++) {
    for (let i = 0; i < circle.length / 2; i++) {
      const a = circle[i]!;
      const b = circle[circle.length - 1 - i]!;
      if (a !== null && b !== null) matches.push(game(a, b));
    }
    circle.splice(1, 0, circle.pop()!);
  }
  return { teams, slots, matches };
}

export function createBracket(teams: number): Bracket {
  const everyone = Array.from({ length: teams }, (_, i) => i);
  return { rounds: [createRound(everyone, finalists)], final: [] };
}

export function countWins(round: Round) {
  const table = new Map(round.teams.map((team) => [team, { wins: 0, losses: 0 }]));
  for (const { a, b, winner } of round.matches) {
    if (!winner) continue;
    table.get(winner === 'A' ? a : b)!.wins++;
    table.get(winner === 'A' ? b : a)!.losses++;
  }
  return table;
}

/** Splits a finished round into teams that took a place and teams still level on the last one. */
export function settleRound(round: Round) {
  if (round.matches.some((match) => !match.winner)) return null;
  const table = countWins(round);

  const wins = (team: number) => table.get(team)!.wins;

  const order = [...round.teams].sort((a, b) => wins(b) - wins(a));
  const limit = wins(order[round.slots - 1]!);
  const level = order.filter((team) => wins(team) === limit);
  const above = order.filter((team) => wins(team) > limit);
  return above.length + level.length === round.slots
    ? { advanced: [...above, ...level], tied: [] }
    : { advanced: above, tied: level };
}

/** Both finalists, once every tie for the last place is broken. */
export function readQualified(rounds: Round[]) {
  return rounds.flatMap((round) => settleRound(round)?.advanced ?? []);
}

export function countScore(final: Game[]) {
  return {
    A: final.filter((match) => match.winner === 'A').length,
    B: final.filter((match) => match.winner === 'B').length,
  };
}

/** The champion of the best of five, or null while it is still open. */
export function readChampion(final: Game[]): Side | null {
  const score = countScore(final);
  return score.A === winsNeeded ? 'A' : score.B === winsNeeded ? 'B' : null;
}

function sameTeams(a: number[], b: number[]) {
  return a.length === b.length && a.every((team) => b.includes(team));
}

// Rebuilds everything that follows from the results. Later stages stay when their teams do.
function rebuild(bracket: Bracket): Bracket {
  const rounds: Round[] = [];
  let round: Round | undefined = bracket.rounds[0];
  while (round) {
    rounds.push(round);
    const settled = settleRound(round);
    if (!settled) return { rounds, final: [] };
    if (!settled.tied.length) break;
    const slots: number = round.slots - settled.advanced.length;
    const old: Round | undefined = bracket.rounds[rounds.length];
    round =
      old && old.slots === slots && sameTeams(old.teams, settled.tied)
        ? old
        : createRound(settled.tied, slots);
  }

  const [a, b] = readQualified(rounds) as [number, number];
  const first = bracket.final[0];
  const final =
    first && sameTeams([first.a, first.b], [a, b])
      ? bracket.final
      : Array.from({ length: longestFinal }, () => game(a, b));
  return { rounds, final };
}

function decideFinal(final: Game[], index: number, winner: Side | null) {
  let open = true;
  return final.map((match, i) => {
    const own = i === index ? winner : (match.winner ?? null);
    const kept = open ? own : null;
    const next = { ...match, winner: kept };
    const before = final.slice(0, i).map((row, n) => (n === index ? { ...row, winner } : row));
    // Games are played in order, and none follows the third win.
    open = open && !!kept && !readChampion([...before, next]);
    return next;
  });
}

/**
 * Saves, corrects or clears one result. Returns null when the game cannot be played yet.
 * `lost` counts the other results that no longer make sense after the change.
 */
export function decide(bracket: Bracket, id: string, winner: Side | null) {
  const inFinal = bracket.final.findIndex((match) => String(match._id) === id);
  let next: Bracket;
  if (inFinal >= 0) {
    const final = decideFinal(bracket.final, inFinal, winner);
    if (winner && !final[inFinal]!.winner) return null;
    next = { rounds: bracket.rounds, final };
  } else {
    next = rebuild({
      rounds: bracket.rounds.map((round) => ({
        ...round,
        matches: round.matches.map((match) =>
          String(match._id) === id ? { ...match, winner } : match,
        ),
      })),
      final: bracket.final,
    });
  }

  const played = (state: Bracket) =>
    [...state.rounds.flatMap((round) => round.matches), ...state.final]
      .filter((match) => match.winner && String(match._id) !== id)
      .map((match) => String(match._id));

  const left = new Set(played(next));
  return { bracket: next, lost: played(bracket).filter((other) => !left.has(other)).length };
}

export function findGame(bracket: Bracket, id: string) {
  return [...bracket.rounds.flatMap((round) => round.matches), ...bracket.final].find(
    (match) => String(match._id) === id,
  );
}

/** The group table, from the best team down. */
export function readStandings(bracket: Bracket) {
  const group = bracket.rounds[0]!;
  const qualified = readQualified(bracket.rounds);
  const last = bracket.rounds.at(-1)!;
  const tied = bracket.rounds.length > 1 && !settleRound(last) ? last.teams : [];
  const finished = !!settleRound(group);
  return [...countWins(group)]
    .map(([team, row]) => ({
      team,
      ...row,
      status: !finished
        ? ('playing' as const)
        : qualified.includes(team)
          ? ('advanced' as const)
          : tied.includes(team)
            ? ('tied' as const)
            : ('out' as const),
    }))
    .sort(
      (a, b) =>
        b.wins - a.wins ||
        Number(b.status === 'advanced') - Number(a.status === 'advanced') ||
        a.losses - b.losses ||
        a.team - b.team,
    );
}
