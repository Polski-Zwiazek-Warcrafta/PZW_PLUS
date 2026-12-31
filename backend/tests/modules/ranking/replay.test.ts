import { expect, it } from 'vitest';
import type { Side } from '../../../src/modules/ranking/engine.js';
import { replay, type LedgerMatch } from '../../../src/modules/ranking/replay.js';

const rules = { win: 3, bonus: 4, loss: -1 };
const start = { mmr: 1500, deviation: 100 };

function match(id: string, order: number, players: string, winner: Side | null = null) {
  const empty: LedgerMatch = {
    id,
    order,
    seasonId: 's',
    rules,
    winner: null,
    players: [...players].map((playerId, i) => ({
      playerId,
      side: i < 3 ? 'A' : 'B',
      points: 0,
      before: start,
      after: start,
    })),
  };
  return winner ? replay(empty, winner).matches[0]! : empty;
}

it('it should rate one result and count it once for every player', () => {
  const { matches, ratings, totals } = replay(match('1', 1, 'abcdef'), 'A');

  expect(matches[0]?.players.map((p) => p.points)).toEqual([3, 3, 3, -1, -1, -1]);

  expect(ratings.get('a')!.mmr).toBeGreaterThan(1500);

  expect(totals.find((row) => row.playerId === 'a')).toMatchObject({
    points: 3,
    wins: 1,
    losses: 0,
  });

  expect(totals.find((row) => row.playerId === 'd')).toMatchObject({
    points: -1,
    wins: 0,
    losses: 1,
  });
});

it('it should restore the exact state from before an undone match', () => {
  const { matches, ratings, totals } = replay(match('1', 1, 'abcdef', 'A'), null);
  expect(ratings.get('a')).toEqual(start);
  expect(matches[0]).toMatchObject({ winner: null });

  expect(matches[0]?.players.every((p) => p.points === 0)).toBe(true);

  expect(totals.find((row) => row.playerId === 'a')).toMatchObject({ points: -3, wins: -1 });
});

it('it should reach the same ratings after a correction as with the right winner at once', () => {
  const wrong = match('1', 1, 'abcdef', 'A');
  const later = replay(match('2', 2, 'abcxyz'), 'B').matches[0]!;

  // Chain the second match to the ratings from after the first one.
  later.players = later.players.map((p) => ({
    ...p,
    before: wrong.players.find((own) => own.playerId === p.playerId)?.after ?? p.before,
  }));

  const chained = replay(later, 'B').matches[0]!;
  const undone = replay(wrong, null, [chained]);
  const corrected = replay(undone.matches[0]!, 'B', undone.matches.slice(1));

  const right = match('1', 1, 'abcdef', 'B');
  const next = {
    ...chained,
    players: chained.players.map((p) => ({
      ...p,
      before: right.players.find((own) => own.playerId === p.playerId)?.after ?? p.before,
    })),
  };
  const expected = replay(next, 'B');
  for (const id of 'abcxyz') {
    expect(corrected.ratings.get(id)!.mmr).toBeCloseTo(expected.ratings.get(id)!.mmr, 9);
    expect(corrected.ratings.get(id)!.deviation).toBeCloseTo(
      expected.ratings.get(id)!.deviation,
      9,
    );
  }
});

it('it should leave independent matches and earlier results alone', () => {
  const target = match('2', 2, 'abcdef', 'A');
  const others = [match('1', 1, 'abcdef', 'B'), match('3', 3, 'uvwxyz', 'A')];

  expect(replay(target, 'B', others).matches.map((row) => row.id)).toEqual(['2']);
});

it('it should follow an indirect dependency and skip results without a winner', () => {
  const target = match('1', 1, 'abcdef', 'A');
  const linked = [
    match('2', 2, 'auvwxy', 'A'),
    match('3', 3, 'uklmno', 'B'),
    match('4', 4, 'aklmno'),
  ];
  const { matches } = replay(target, null, linked);

  expect(matches.map((row) => row.id)).toEqual(['1', '2', '3', '4']);

  expect(matches[3]?.players[0]?.after).toEqual(matches[3]?.players[0]?.before);
});

it('it should keep the values typed by the streamer after the corrected match', () => {
  const target = match('1', 1, 'abcdef', 'A');
  const edits = [
    {
      order: 2,
      playerId: 'a',
      before: { mmr: 1510, deviation: 99 },
      after: { mmr: 1700, deviation: 99 },
    },
    { order: 3, playerId: 'z', before: start, after: { mmr: 1, deviation: 80 } },
  ];
  const { ratings } = replay(target, null, [], edits);
  expect(ratings.get('a')).toEqual({ mmr: 1700, deviation: 100 });
  expect(ratings.has('z')).toBe(false);
});
