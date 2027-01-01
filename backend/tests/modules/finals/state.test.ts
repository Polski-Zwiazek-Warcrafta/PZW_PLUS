import { beforeEach, expect, it } from 'vitest';
import {
  readFinals,
  readResult,
  saveMap,
  saveResult,
  saveTeams,
} from '../../../src/modules/finals/state.js';
import { Change, MapCycle, Tournament } from '../../../src/modules/league/models.js';
import { Enrollment, Match, Player, Season } from '../../../src/modules/seasons/router.js';
import { readStats } from '../../../src/modules/stats/state.js';
import { createMaps, createPlayers, createSeason } from '../../support/api.js';
import { clearMemory, useMemory } from '../../support/memory.js';

useMemory();

beforeEach(() => {
  clearMemory();
});

async function prepare(finalists = 15, extra = 1) {
  const players = await createPlayers(finalists + extra);
  const ranking = players.slice(0, finalists).map((p, i) => ({
    playerId: p._id,
    nick: p.nick,
    race: p.race,
    place: i + 1,
    rank: 'PL',
    points: 0,
    wins: 1,
    losses: 0,
  }));
  const season = await createSeason({ phase: 'finals', finalists, ranking });
  const ids = players.map((p) => p.id as string);
  const teams = Array.from({ length: finalists / 3 }, (_, i) => ({
    name: 'Team ' + i,
    players: ids.slice(i * 3, i * 3 + 3),
  }));
  return { season, players, ids, teams };
}

const result = (winner: 'A' | 'B' | null, discard = false) => ({ winner, discard });

async function playGroup() {
  for (const { id, a, b } of (await readFinals()).rounds[0]!.matches) {
    await saveResult(id, result(a < b ? 'A' : 'B'));
  }
}

async function playFinal(winners: string) {
  const { final } = await readFinals();
  for (const [i, side] of [...winners].entries()) {
    await saveResult(final[i]!.id, result(side as 'A' | 'B'));
  }
}

it('it should describe finals without a season, before the teams and after the season', async () => {
  expect(await readFinals()).toMatchObject({ season: null, phase: null, teams: [] });
  const { season, ids } = await prepare(6);
  const view = await readFinals();
  expect(view).toMatchObject({ phase: 'finals', finalists: 6, teams: [], score: null });

  expect(view.candidates.map((row) => [row.id, row.place])).toEqual(
    ids.map((id, i) => [id, i < 6 ? i + 1 : null]),
  );

  await Season.updateOne({ _id: season._id }, { $set: { phase: 'closed' } });
  expect(await readFinals()).toMatchObject({ phase: 'closed', candidates: [] });
  await createSeason({ name: 'Sezon 02' });
  expect(await readFinals()).toMatchObject({ season: 'Sezon 02', phase: 'league', teams: [] });
});

it('it should play a whole tournament of fifteen players without touching ratings', async () => {
  const { season, teams } = await prepare();
  const before = JSON.stringify(await Player.find());
  await saveTeams({ teams });
  expect((await readFinals()).rounds[0]!.matches).toHaveLength(10);
  await playGroup();
  const ready = await readFinals();

  expect(ready.standings.map((row) => row.wins)).toEqual([4, 3, 2, 1, 0]);

  expect(ready.score).toEqual({ A: 0, B: 0 });
  expect(await readResult(season.id)).toBeNull();

  await playFinal('ABAA');
  expect(await readFinals()).toMatchObject({ score: { A: 3, B: 1 }, champion: 0 });
  expect(await readResult(season.id)).toEqual({
    team: 'Team 0',
    players: ['P1', 'P2', 'P3'],
    losses: 1,
  });

  const first = (await readFinals()).rounds[0]!.matches[0]!;
  await saveResult(first.id, result(null, true));
  expect(JSON.stringify(await Player.find())).toBe(before);
  expect(await Change.countDocuments({})).toBe(0);
  expect(await Match.countDocuments({})).toBe(0);
  expect(await Enrollment.countDocuments({})).toBe(0);
  expect((await readStats('season')).matches).toBe(0);
});

it('it should seat a reserve and keep results after the teams change', async () => {
  const { teams, ids } = await prepare(6);
  await saveTeams({ teams });
  const [match] = (await readFinals()).rounds[0]!.matches;
  await saveResult(match!.id, result('A'));
  teams[1] = { name: 'Nowa', players: [ids[3]!, ids[4]!, ids[6]!] };
  await saveTeams({ teams });
  const view = await readFinals();
  expect(view.teams[1]).toMatchObject({
    name: 'Nowa',
    players: [{ nick: 'P4' }, { nick: 'P5' }, { nick: 'P7' }],
  });
  expect(view.rounds[0]!.matches[0]!.winner).toBe('A');
  expect(await Tournament.countDocuments({})).toBe(1);
});

it('it should refuse a wrong number of teams, unknown players and a closed season', async () => {
  const { season, teams } = await prepare();
  await expect(saveTeams({ teams: teams.slice(1) })).rejects.toThrow('invalid_teams');
  await expect(saveResult('a'.repeat(24), result('A'))).rejects.toThrow('no_teams');
  const stranger = { name: 'X', players: [...teams[0]!.players.slice(1), 'a'.repeat(24)] };
  await expect(saveTeams({ teams: [stranger, ...teams.slice(1)] })).rejects.toThrow(
    'missing_player',
  );
  await saveTeams({ teams });
  await expect(saveResult('a'.repeat(24), result('A'))).rejects.toThrow('missing_match');
  await Season.updateOne({ _id: season._id }, { $set: { phase: 'closed' } });
  await expect(saveTeams({ teams })).rejects.toThrow('no_finals');
});

it('it should ask before a correction removes later results', async () => {
  const { teams } = await prepare();
  await saveTeams({ teams });
  await playGroup();
  const { final } = await readFinals();
  await expect(saveResult(final[2]!.id, result('A'))).rejects.toThrow('final_order');
  await playFinal('AB');
  const { rounds } = await readFinals();
  const group = rounds[0]!.matches;
  const first = group.find((row) => [row.a, row.b].sort().join() === '0,1')!;
  await expect(saveResult(first.id, result(null))).rejects.toThrow('later_results');
  expect((await readFinals()).score).toEqual({ A: 1, B: 1 });
  await saveResult(first.id, result(null, true));
  expect((await readFinals()).final).toEqual([]);
});

it('it should set, change and clear the map of a game chosen from the library', async () => {
  const { teams } = await prepare(6);
  const [b, a] = await createMaps('B', 'A');
  await saveTeams({ teams });
  const { maps, rounds } = await readFinals();

  expect(maps.map((map) => map.name)).toEqual(['A', 'B']);

  const id = rounds[0]!.matches[0]!.id;

  const played = async () => (await readFinals()).rounds[0]!.matches[0]!;

  await saveMap(id, a!.id);
  await saveResult(id, result('B'));
  expect(await played()).toMatchObject({ map: 'A', winner: 'B' });

  // The same map may be used again and a played game can be corrected.
  const [game] = (await readFinals()).final;
  await saveMap(game!.id, a!.id);
  await saveMap(id, b!.id);
  expect(await played()).toMatchObject({ map: 'B', winner: 'B' });
  expect((await readFinals()).final[0]!.map).toBe('A');

  await saveMap(id, null);
  expect((await played()).map).toBeNull();
  expect(await MapCycle.countDocuments()).toBe(0);
});

it('it should refuse a missing game or map and keep the name of a removed map', async () => {
  const { teams } = await prepare(6);
  const [map] = await createMaps('A');
  await expect(saveMap('a'.repeat(24), map!.id)).rejects.toThrow('no_teams');
  await saveTeams({ teams });
  const id = (await readFinals()).rounds[0]!.matches[0]!.id;
  await saveMap(id, map!.id);
  await expect(saveMap('a'.repeat(24), map!.id)).rejects.toThrow('missing_match');

  map!.archivedAt = new Date();
  await map!.save();
  await expect(saveMap(id, map!.id)).rejects.toThrow('missing_map');
  const state = await readFinals();
  expect(state.maps).toEqual([]);
  expect(state.rounds[0]!.matches[0]!.map).toBe('A');
});
