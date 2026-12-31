import { beforeEach, expect, it } from 'vitest';
import { Lobby, MapCycle, Round } from '../../../src/modules/league/models.js';
import { drawMap, readWheel } from '../../../src/modules/lobby/wheel.js';
import { LeagueMap } from '../../../src/modules/maps/router.js';
import { createMaps, createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, change, visit } = useApi();

const first = () => 0;

beforeEach(async () => {
  clearMemory();
  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
});

async function names() {
  return (await readWheel()).map((map) => map.name);
}

it('it should use every map up before the cycle starts again', async () => {
  await createMaps('A', 'B', 'C');

  await drawMap((count) => count - 1);

  expect(await names()).toEqual(['A', 'B']);
  await drawMap(first);
  expect(await names()).toEqual(['B']);
  await drawMap(first);
  expect(await names()).toEqual(['A', 'B', 'C']);
  await drawMap(first);
  expect(await names()).toEqual(['B', 'C']);
  expect(await MapCycle.countDocuments({})).toBe(1);
});

it('it should follow changes of the library in the running cycle', async () => {
  const [a, b] = await createMaps('A', 'B');
  await drawMap(first);
  await createMaps('C');
  await LeagueMap.updateOne({ _id: b!._id }, { $set: { archivedAt: new Date() } });
  expect(await names()).toEqual(['C']);
  await LeagueMap.updateOne({ _id: a!._id }, { $set: { archivedAt: new Date() } });
  await drawMap(first);
  expect(await names()).toEqual(['C']);
});

it('it should change the map of the current round only', async () => {
  await createMaps('A', 'B', 'C');
  const old = (await Round.findOne({}))!;
  await Lobby.create({ roundId: old._id, number: 1, state: 'playing' });
  await change('/wheel');
  const before = (await admin('/lobby')).body.lobbies[0].map;
  await change('/start');
  await change('/close');
  expect((await visit('/lobby')).body.round.map).toBeNull();
  const state = await change('/wheel');
  expect(state.round?.map).not.toBeNull();
  expect(state.lobbies[0]?.map).toEqual(before);
});

it('it should serve the picture separately from the lobby', async () => {
  const image = 'data:image/jpeg;base64,/9j/AAAA';
  await LeagueMap.create({ name: 'A', image });
  const { round } = await change('/wheel');
  expect(JSON.stringify(round)).not.toContain('base64');
  const address = round!.map!.image!.replace('/api', '');
  const { response } = await visit(address);
  expect(response.headers.get('content-type')).toBe('image/jpeg');
  expect(response.headers.get('cache-control')).toContain('max-age');
  expect((await visit('/lobby/rounds/' + 'a'.repeat(24) + '/map')).status).toBe(404);
  expect((await visit('/lobby/rounds/x/map')).status).toBe(400);
});

it('it should refuse a draw without maps, a closed round or the league phase', async () => {
  expect((await admin('/lobby/wheel', 'POST')).body.error).toBe('no_maps');
  await Round.updateOne({}, { $set: { closedAt: null } });
  expect((await admin('/lobby/wheel', 'POST')).body.error).toBe('listening');
  await Round.deleteMany({});
  expect((await admin('/lobby/wheel', 'POST')).body.error).toBe('no_round');
  clearMemory();
  await expect(drawMap()).rejects.toThrow('no_league_season');
});

it('it should return the remaining maps to the panel', async () => {
  await createMaps('A');
  expect((await admin('/lobby/wheel')).body).toEqual([{ id: expect.any(String), name: 'A' }]);
  expect((await visit('/admin/lobby/wheel')).status).toBe(401);
});

it('it should bring all maps back without changing the drawn map', async () => {
  await createMaps('A', 'B', 'C');
  await change('/wheel');
  const { round } = await change('/wheel');
  expect(await names()).toHaveLength(1);
  const state = await change('/wheel', 'DELETE');
  expect(state.round).toEqual(round);
  expect(await names()).toEqual(['A', 'B', 'C']);
  await change('/wheel', 'DELETE');
  await drawMap(first);
  expect(await names()).toEqual(['B', 'C']);
});

it('it should refuse to refill the wheel to guests and during signups', async () => {
  await createMaps('A', 'B');
  await drawMap(first);
  expect((await visit('/admin/lobby/wheel', 'DELETE')).status).not.toBe(200);
  await Round.updateOne({}, { $set: { closedAt: null } });
  const refused = await admin('/lobby/wheel', 'DELETE');
  expect([refused.status, refused.body]).toEqual([409, { error: 'listening' }]);
  expect(await names()).toEqual(['B']);
});
