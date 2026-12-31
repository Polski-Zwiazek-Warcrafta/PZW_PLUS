import { beforeEach, expect, it } from 'vitest';
import { readProfile, readRanking } from '../../../src/modules/ranking/state.js';
import { Enrollment, Match, Player, Season } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason } from '../../support/api.js';
import { clearMemory, useMemory } from '../../support/memory.js';

useMemory();
let season: Awaited<ReturnType<typeof createSeason>>;

beforeEach(async () => {
  clearMemory();
  season = await createSeason({ minimumGames: 10 });
});

async function enroll(rows: [mmr: number, points: number, wins: number, losses: number][]) {
  const players = await createPlayers(rows.length);

  await Promise.all(
    rows.map(async ([mmr, points, wins, losses], i) => {
      await Player.updateOne({ _id: players[i]!._id }, { $set: { mmr } });
      await Enrollment.create({
        seasonId: season._id,
        playerId: players[i]!._id,
        points,
        wins,
        losses,
      });
    }),
  );

  return players;
}

function play(players: { _id: unknown }[], number: number, winner?: 'A' | 'B') {
  const rating = { mmr: 1500, deviation: 100 };
  return Match.create({
    seasonId: season._id,
    lobbyId: new Player()._id,
    number,
    order: number,
    round: 1,
    lobbyNumber: 1,
    playedAt: new Date(),
    map: { mapId: new Player()._id, name: 'Feralas' },
    rules: { win: 3, bonus: 4, loss: -1, version: '0' },
    ...(winner ? { winner } : {}),
    players: players.slice(0, 6).map((p, i) => ({
      playerId: p._id,
      race: 'Orki',
      side: i < 3 ? 'A' : 'B',
      points: i < 3 ? 3 : -1,
      before: rating,
      after: rating,
    })),
  });
}

it('it should put active players with the highest rating first and the rest by points', async () => {
  await enroll([
    [1500, 10, 5, 5],
    [2000, 5, 5, 4],
    [1700, 1, 5, 5],
    [1000, 90, 9, 0],
  ]);
  const { rows, ranks, finalists } = await readRanking();

  expect(rows.map((row) => [row.place, row.nick, row.kind])).toEqual([
    [1, 'P3', 'MMR'],
    [2, 'P1', 'MMR'],
    [3, 'P4', 'PKT'],
    [4, 'P2', 'PKT'],
  ]);

  expect([rows[0]?.rank, ranks[0], finalists]).toEqual(['BM+', 'PL+', 15]);
});

it('it should show the last ten results without undone matches', async () => {
  const players = await enroll(Array.from({ length: 6 }, () => [1500, 3, 5, 5]));
  for (let i = 1; i <= 12; i++) await play(players, i, i === 12 ? 'B' : 'A');
  await play(players, 13);
  const row = (await readRanking()).rows.find((p) => p.nick === 'P1')!;
  expect(row.form).toEqual([...Array(9).fill(true), false]);
});

it('it should return a public profile with four recent results and no rating', async () => {
  const players = await enroll(Array.from({ length: 6 }, () => [1500, 3, 5, 5]));
  for (let i = 1; i <= 5; i++) await play(players, i, 'A');
  const profile = (await readProfile(players[0]!.id))!;

  expect(profile.matches.map((row) => row.number)).toEqual([5, 4, 3, 2]);

  expect(profile.matches[0]).toEqual({ number: 5, map: 'Feralas', won: true, points: 3 });
  expect(profile.player).toMatchObject({ nick: 'P1', wins: 5, losses: 5 });
  expect(JSON.stringify(profile)).not.toMatch(/mmr"|deviation/);
  expect(await readProfile('a'.repeat(24))).toBeNull();
});

it('it should keep the frozen table during the finals', async () => {
  const [player] = await enroll([[2000, 5, 10, 5]]);
  const row = {
    place: 1,
    nick: 'P1',
    race: 'Orki',
    rank: 'Blademaster',
    points: 5,
    wins: 10,
    losses: 5,
  };
  await Season.updateOne({}, { $set: { phase: 'finals', ranking: [row] } });
  await Player.updateOne({}, { $set: { mmr: 100 } });
  const { rows } = await readRanking();
  expect(rows).toEqual([
    { ...row, id: null, rank: 'BM', kind: 'MMR', form: [], mmr: null, deviation: null },
  ]);
  expect(await readProfile(player!.id)).toBeNull();
});

it('it should describe an empty season and an application without one', async () => {
  expect(await readRanking()).toMatchObject({ season: 'Sezon 01', rows: [] });
  clearMemory();
  expect(await readRanking()).toMatchObject({ season: null, rows: [] });
});
