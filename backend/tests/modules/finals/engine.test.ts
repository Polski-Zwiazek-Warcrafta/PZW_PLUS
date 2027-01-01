import { expect, it } from 'vitest';
import type { Side } from '@pzw/shared';
import {
  countScore,
  createBracket,
  createRound,
  decide,
  findGame,
  readChampion,
  readQualified,
  readStandings,
  type Bracket,
} from '../../../src/modules/finals/engine.js';

function play(bracket: Bracket, id: unknown, winner: Side | null) {
  const result = decide(bracket, String(id), winner);
  if (!result) throw new Error('refused');
  return result.bracket;
}

// Plays a whole round. The list gives the winner of every pair, e.g. "0-1": 0.
function playRound(bracket: Bracket, index: number, winner: (a: number, b: number) => number) {
  return bracket.rounds[index]!.matches.reduce(
    (state, { _id, a, b }) => play(state, _id, winner(a, b) === a ? 'A' : 'B'),
    bracket,
  );
}

const lower = (a: number, b: number) => Math.min(a, b);

// Every team beats the next half of the circle, so all of them finish level.
const cycle = (size: number) => (a: number, b: number) =>
  (b - a + size) % size <= (size - 1) / 2 ? a : b;

function playFinal(bracket: Bracket, winners: string) {
  return [...winners].reduce(
    (state, side, i) => play(state, state.final[i]!._id, side as Side),
    bracket,
  );
}

it.each([
  [2, 1],
  [3, 3],
  [4, 6],
  [5, 10],
  [10, 45],
])('it should let %i teams play each other once in %i matches', (teams, count) => {
  const [group] = createBracket(teams).rounds;
  const pairs = group!.matches.map(({ a, b }) => [a, b].sort((x, y) => x - y).join('-'));
  expect(new Set(pairs).size).toBe(count);
  expect(pairs).toHaveLength(count);
  for (let team = 0; team < teams; team++) {
    expect(group!.matches.filter(({ a, b }) => a === team || b === team)).toHaveLength(teams - 1);
  }
});

it('it should advance the two best teams once the whole group is played', () => {
  const start = createBracket(5);

  expect(readStandings(start).every((row) => row.status === 'playing')).toBe(true);

  const done = playRound(start, 0, lower);
  expect(done.rounds).toHaveLength(1);

  expect(readStandings(done).map(({ team, wins, status }) => [team, wins, status])).toEqual([
    [0, 4, 'advanced'],
    [1, 3, 'advanced'],
    [2, 2, 'out'],
    [3, 1, 'out'],
    [4, 0, 'out'],
  ]);

  expect(done.final).toHaveLength(5);
  expect(done.final[0]).toMatchObject({ a: 0, b: 1 });
});

it('it should advance two teams level on the first place without a tie-break', () => {
  // 0 and 1 win three matches each, so the order between them does not matter.
  const done = playRound(createBracket(5), 0, (a, b) =>
    a + b === 1 ? 0 : [a, b].includes(0) && [a, b].includes(4) ? 4 : lower(a, b),
  );
  expect(done.rounds).toHaveLength(1);
  expect(readQualified(done.rounds).sort()).toEqual([0, 1]);
});

it('it should keep the decided place and replay only the tied teams', () => {
  // Team 0 wins everything, teams 1, 2 and 3 beat each other in a circle, team 4 loses everything.
  const winner = (a: number, b: number) => {
    const [x, y] = [Math.min(a, b), Math.max(a, b)];
    return x === 1 && y === 3 ? 3 : x;
  };

  let bracket = playRound(createBracket(5), 0, winner);
  expect(bracket.rounds[1]).toMatchObject({ teams: [1, 2, 3], slots: 1 });
  expect(bracket.rounds[1]!.matches).toHaveLength(3);
  expect(bracket.final).toEqual([]);

  expect(readStandings(bracket).map((row) => row.status)).toEqual([
    'advanced',
    'tied',
    'tied',
    'tied',
    'out',
  ]);

  // Another circle needs one more round, without any limit.
  bracket = playRound(bracket, 1, winner);
  bracket = playRound(bracket, 2, winner);
  expect(bracket.rounds).toHaveLength(4);
  bracket = playRound(bracket, 3, lower);
  expect(readQualified(bracket.rounds)).toEqual([0, 1]);
  expect(bracket.final).toHaveLength(5);
});

it('it should fill both places from a tie of the whole group', () => {
  let bracket = playRound(createBracket(5), 0, cycle(5));
  expect(bracket.rounds[1]).toMatchObject({ slots: 2 });
  expect(bracket.rounds[1]!.matches).toHaveLength(10);

  // One team wins the round alone, and the next three meet again for the other place.
  const circle = (a: number, b: number) => {
    const [x, y] = [Math.min(a, b), Math.max(a, b)];
    return x === 1 && y === 3 ? 3 : x;
  };

  bracket = playRound(bracket, 1, circle);
  expect(bracket.rounds[2]).toMatchObject({ teams: [1, 2, 3], slots: 1 });
  bracket = playRound(bracket, 2, lower);
  expect(readQualified(bracket.rounds)).toEqual([0, 1]);
});

it.each([
  [2, 1],
  [3, 3],
  [4, 6],
])('it should break a tie of %i teams in %i matches', (teams, count) => {
  const numbers = Array.from({ length: teams }, (_, i) => i + 1);
  expect(createRound(numbers, 1).matches).toHaveLength(count);
});

it.each([
  ['AAA', 'A', 3, 0],
  ['ABAA', 'A', 3, 1],
  ['BABAB', 'B', 2, 3],
])('it should finish the final %s after the third win', (winners, champion, a, b) => {
  const ready = playRound(createBracket(5), 0, lower);
  const before = playFinal(ready, winners.slice(0, -1));
  expect(readChampion(before.final)).toBeNull();
  const done = playFinal(ready, winners);
  expect(readChampion(done.final)).toBe(champion);
  expect(countScore(done.final)).toEqual({ A: a, B: b });
  const next = done.final[winners.length];
  if (next) expect(decide(done, String(next._id), 'A')).toBeNull();
});

it('it should play the final in order and drop games that follow a correction', () => {
  const ready = playRound(createBracket(5), 0, lower);
  expect(decide(ready, String(ready.final[1]!._id), 'A')).toBeNull();
  const done = playFinal(ready, 'ABABA');
  // With the second game for A the series ends 3–0, so two later games never happen.
  const corrected = decide(done, String(done.final[1]!._id), 'A')!;
  expect(corrected.lost).toBe(2);
  expect(countScore(corrected.bracket.final)).toEqual({ A: 3, B: 0 });
  const cleared = decide(done, String(done.final[3]!._id), null)!;
  expect(cleared.lost).toBe(1);
  expect(countScore(cleared.bracket.final)).toEqual({ A: 2, B: 1 });
  expect(decide(done, String(done.final[4]!._id), 'B')!.lost).toBe(0);
});

it('it should keep later stages when a correction does not change their teams', () => {
  const done = playFinal(playRound(createBracket(5), 0, lower), 'AB');

  const find = (x: number, y: number) =>
    done.rounds[0]!.matches.find(({ a, b }) => [a, b].includes(x) && [a, b].includes(y))!;

  const other = find(3, 4);
  const harmless = decide(done, String(other._id), other.a === 4 ? 'A' : 'B')!;
  expect(harmless.lost).toBe(0);
  expect(harmless.bracket.final).toBe(done.final);

  // Level with team 1, team 2 now gets a tie-break and the old final is gone.
  const key = find(1, 2);
  const changed = decide(done, String(key._id), key.a === 2 ? 'A' : 'B')!;
  expect(changed.lost).toBe(2);
  expect(changed.bracket.final[0]).toMatchObject({ a: 0, b: 2 });

  const reopened = decide(done, String(key._id), null)!;
  expect(reopened).toMatchObject({ lost: 2, bracket: { final: [] } });
  expect(findGame(reopened.bracket, String(key._id))?.winner).toBeNull();
  expect(findGame(done, 'missing')).toBeUndefined();
});
