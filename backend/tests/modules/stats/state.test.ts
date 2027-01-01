import type { Types } from 'mongoose';
import { beforeEach, expect, it } from 'vitest';
import type { PlayerInput, RaceStats } from '@pzw/shared';
import { Enrollment, Match, Player, Season } from '../../../src/modules/seasons/router.js';
import { mapStats, raceStats, readStats } from '../../../src/modules/stats/state.js';
import { createPlayers, createSeason } from '../../support/api.js';
import { clearMemory, useMemory } from '../../support/memory.js';

useMemory();

beforeEach(clearMemory);

type Race = PlayerInput['race'];
type Doc = { _id: Types.ObjectId };

const found = (rows: RaceStats[], race: Race) => rows.find((row) => row.race === race)!;

function enroll(season: Doc, player: Doc, points = 0) {
  return Enrollment.create({ seasonId: season._id, playerId: player._id, points });
}

function play(
  season: Doc,
  players: Doc[],
  { winner = 'A' as 'A' | 'B' | null, races = [] as Race[], map = 'Feralas', number = 1 } = {},
) {
  const rating = { mmr: 1500, deviation: 100 };
  return Match.create({
    seasonId: season._id,
    lobbyId: new Player()._id,
    number,
    order: number,
    round: 1,
    lobbyNumber: 1,
    playedAt: new Date(number * 1000),
    map: { mapId: new Player()._id, name: map },
    rules: { win: 3, bonus: 4, loss: -1, version: '0' },
    ...(winner ? { winner } : {}),
    players: players.map((p, i) => ({
      playerId: p._id,
      race: races[i] ?? 'Orki',
      side: i < 3 ? 'A' : 'B',
      points: 0,
      before: rating,
      after: rating,
    })),
  });
}

it('it should count every participant of a race separately', () => {
  const players = ['a', 'b', 'c'].map((id) => ({ id, race: 'Orki' }));
  const match = {
    winner: 'A',
    players: [
      { playerId: 'a', race: 'Orki', side: 'A' },
      { playerId: 'b', race: 'Orki', side: 'A' },
      { playerId: 'c', race: 'Orki', side: 'B' },
      { playerId: 'x', race: 'Orki', side: 'B' },
    ],
  };
  expect(found(raceStats(players, [match]), 'Orki')).toEqual({
    race: 'Orki',
    players: 3,
    winRatio: 67,
  });
  expect(found(raceStats(players, [match]), 'Ludzie')).toMatchObject({
    players: 0,
    winRatio: null,
  });
});

it('it should keep one row for a renamed or re-added map and sort by popularity', () => {
  const rows = [
    ['1', 'New name'],
    ['1', 'Old name'],
    ['2', 'Feralas'],
    ['3', 'Arena'],
    ['4', 'Feralas'],
    ['5', 'Feralas'],
  ].map(([mapId, name]) => ({ map: { mapId, name: name! } }));
  expect(mapStats(rows)).toEqual([
    { name: 'Feralas', matches: 3 },
    { name: 'New name', matches: 2 },
    { name: 'Arena', matches: 1 },
  ]);
  expect(mapStats([])).toEqual([]);
});

it('it should use the profile race for numbers and the match race for results', async () => {
  const season = await createSeason();
  const players = await createPlayers(6);

  await Promise.all(players.map((p) => enroll(season, p)));

  await play(season, players);
  await Player.updateOne({ _id: players[0]!._id }, { $set: { race: 'Nocne elfy' } });
  const { everyone, best, matches } = await readStats('season');
  expect(matches).toBe(1);
  expect(found(everyone, 'Nocne elfy')).toMatchObject({ players: 1, winRatio: null });
  expect(found(everyone, 'Orki')).toMatchObject({ players: 5, winRatio: 50 });
  expect(found(best, 'Nocne elfy').players).toBe(1);
  expect(found(best, 'Orki').players).toBe(5);
});

it('it should ignore a match with a withdrawn result', async () => {
  const season = await createSeason();
  const players = await createPlayers(6);

  await Promise.all(players.map((p) => enroll(season, p)));

  await play(season, players, { winner: null });
  const result = await readStats('season');
  expect(result).toMatchObject({ players: 6, matches: 0, maps: [] });
  expect(found(result.everyone, 'Orki').winRatio).toBeNull();
});

it('it should choose the best players by points below the number of games for the rating', async () => {
  const season = await createSeason({ finalists: 6, minimumGames: 1 });
  const players = await createPlayers(7);
  await Player.updateOne({ _id: players[6]!._id }, { $set: { mmr: 2500, race: 'Ludzie' } });

  await Promise.all(players.map((p, i) => enroll(season, p, i === 6 ? 0 : 10)));

  await play(season, [...players.slice(1)], {
    winner: 'B',
    races: ['Orki', 'Orki', 'Orki', 'Orki', 'Orki', 'Ludzie'],
  });
  const before = await readStats('season');
  expect(before.top).toBe(6);
  expect(found(before.everyone, 'Ludzie')).toMatchObject({ players: 1, winRatio: 100 });
  expect(found(before.best, 'Ludzie')).toMatchObject({ players: 0, winRatio: null });
  expect(found(before.best, 'Orki')).toMatchObject({ players: 6, winRatio: 40 });

  // The earlier match counts as soon as the player enters the top.
  await Enrollment.updateOne({ playerId: players[6]!._id }, { $set: { points: 11 } });
  const after = await readStats('season');
  expect(found(after.best, 'Ludzie')).toMatchObject({ players: 1, winRatio: 100 });
  expect(found(after.best, 'Orki').players).toBe(5);
});

it('it should always include the best rated players with enough games', async () => {
  const season = await createSeason({ finalists: 6, minimumGames: 3 });
  const players = await createPlayers(7);
  const last = players[6]!._id;
  await Player.updateOne({ _id: last }, { $set: { mmr: 2500, race: 'Ludzie' } });

  await Promise.all(players.map((p, i) => enroll(season, p, i === 6 ? -3 : 10)));

  await Enrollment.updateOne({ playerId: last }, { $set: { losses: 2 } });
  expect(found((await readStats('season')).best, 'Ludzie').players).toBe(0);
  await Enrollment.updateOne({ playerId: last }, { $set: { losses: 3 } });
  const { best } = await readStats('season');
  expect(found(best, 'Ludzie').players).toBe(1);
  expect(found(best, 'Orki').players).toBe(5);
});

it('it should count ranks and accept fewer players than the top needs', async () => {
  const season = await createSeason();
  const [first, second] = await createPlayers(3);
  await Player.updateOne({ _id: first!._id }, { $set: { mmr: 1600 } });
  await Promise.all([enroll(season, first!), enroll(season, second!)]);
  const { players, best, ranks } = await readStats('season');
  expect(players).toBe(2);
  expect(found(best, 'Orki').players).toBe(2);

  expect(ranks.filter((rank) => rank.players)).toEqual([
    { name: 'Blademaster', short: 'BM', players: 1 },
    { name: 'Rifleman+', short: 'RF+', players: 1 },
  ]);
});

it('it should add up all seasons except a deleted one', async () => {
  const players = await createPlayers(6);
  const phases = ['closed', 'deleted', 'league'];
  for (const [i, phase] of phases.entries()) {
    const season = await createSeason({ name: phase, phase });

    await Promise.all(players.map((p) => enroll(season, p, 1)));

    await play(season, players, { map: phase, number: i + 1 });
  }
  expect(await readStats('season')).toMatchObject({ season: 'league', players: 6, matches: 1 });
  const all = await readStats('all');
  expect(all).toMatchObject({ season: 'league', players: 6, matches: 2 });

  expect(all.maps.map((map) => map.name)).toEqual(['closed', 'league']);
});

it('it should return an empty season scope between seasons', async () => {
  const season = await createSeason({ phase: 'closed', finalists: 9 });
  const players = await createPlayers(6);

  await Promise.all(players.map((p) => enroll(season, p)));

  await play(season, players);
  expect(await readStats('season')).toMatchObject({ season: null, players: 0, matches: 0 });
  expect(await readStats('all')).toMatchObject({ season: null, players: 6, matches: 1, top: 9 });
  await Season.updateOne({ _id: season._id }, { $set: { phase: 'deleted' } });
  expect(await readStats('all')).toMatchObject({ players: 0, matches: 0, top: 0 });
});
