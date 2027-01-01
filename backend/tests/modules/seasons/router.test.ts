import { once } from 'node:events';
import { it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import * as finals from '../../../src/modules/finals/state.js';
import { Lobby, Reservation } from '../../../src/modules/league/models.js';
import { clearMemory, useMemory } from '../../support/memory.js';
import { createApp } from '../../../src/app.js';
import { Season, Enrollment, Player } from '../../../src/modules/seasons/router.js';
vi.mock('../../../src/modules/finals/state.js', { spy: true });

useMemory();

const credentials = { login: 'demo', password: 'fake' };
const server = createApp(
  () => true,
  credentials,
  false,
  async () => false,
);
let url: string;
let headers: Record<string, string>;

beforeAll(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('address');
  const api = 'http://127.0.0.1:' + address.port + '/api';
  const response = await fetch(api + '/auth/login', {
    method: 'POST',
    headers: { 'x-pzw': '1', 'content-type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  headers = {
    cookie: response.headers.get('set-cookie')!.split(';')[0]!,
    Authorization: 'Bearer ' + (await response.json()).token,
    'content-type': 'application/json',
  };
  url = api + '/admin/seasons';
});

afterEach(() => {
  clearMemory();
  vi.restoreAllMocks();
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

function start(options: object) {
  return fetch(url, { headers, method: 'POST', body: JSON.stringify(options) });
}

it('it should require authentication for both reading and creating seasons', async () => {
  for (const method of ['GET', 'POST']) expect((await fetch(url, { method })).status).toBe(401);
});

it('it should reject incomplete teams and obsolete map selections before insertion', async () => {
  expect((await start({ name: 'Winter', finalists: 8 })).status).toBe(400);
  expect((await start({ name: 'Winter', mapIds: ['a'.repeat(24)] })).status).toBe(400);
});

it('it should start the league without a map selection and reject a concurrent start', async () => {
  vi.spyOn(Season, 'createIndexes').mockResolvedValue(undefined);
  const data = { name: 'Winter', finalists: 12, minimumGames: 10 };
  const created = new Season({ ...data, phase: 'league' });
  const insert = vi
    .spyOn(Season, 'create')
    .mockResolvedValueOnce(created as never)
    .mockRejectedValueOnce({ code: 11000 });
  const res = await start(data);
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ ...data, phase: 'league', id: created.id });
  expect(insert).toHaveBeenCalledWith({ ...data, phase: 'league' });
  expect((await start(data)).status).toBe(409);
});

it('it should share only the current season name with public viewers', async () => {
  const lookup = vi
    .spyOn(Season, 'findOne')
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(new Season({ name: 'Liga', phase: 'finals' }));
  const path = url.replace('/admin/seasons', '/seasons/active');
  expect(await (await fetch(path)).json()).toBeNull();
  expect(await (await fetch(path)).json()).toEqual({ name: 'Liga' });
  expect(lookup).toHaveBeenCalledWith({ phase: { $in: ['league', 'finals'] } }, 'name');
});

function action(id: string, body: object) {
  return fetch(url + '/' + id, { headers, method: 'POST', body: JSON.stringify(body) });
}

it('it should require exact season name and remove only the requested season', async () => {
  const season = new Season({ phase: 'closed', name: 'Winter' });
  vi.spyOn(Season, 'findOne').mockResolvedValue(season);
  const update = vi.spyOn(Season, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as never);
  for (const name of ['winter', 'Winter ', ''])
    expect((await action(season.id, { action: 'delete', name })).status).toBe(400);
  expect(update).not.toHaveBeenCalled();
  expect((await action(season.id, { action: 'delete', name: 'Winter' })).status).toBe(200);
  expect(update).toHaveBeenCalledWith(
    { _id: season.id, phase: 'closed' },
    { $set: { phase: 'deleted', deletedAt: expect.any(Date) } },
    { runValidators: true },
  );
});

it('it should block fourteen players and freeze standings at fifteen', async () => {
  const season = new Season({ phase: 'league', name: 'Test' });
  const players = Array.from(
    { length: 15 },
    (_, i) => new Player({ nick: 'P' + i, race: 'Orki', mmr: 1500 + i, deviation: 100 }),
  );
  const data = players.map((p) => new Enrollment({ playerId: p._id, seasonId: season._id }));
  vi.spyOn(Season, 'findOne').mockResolvedValue(season);
  vi.spyOn(Enrollment, 'find').mockResolvedValueOnce(data.slice(1)).mockResolvedValue(data);
  vi.spyOn(Player, 'find').mockResolvedValue(players);
  const { Revision } = await import('../../../src/modules/settings/router.js');
  vi.spyOn(Revision, 'findOne').mockReturnValue({ sort: vi.fn().mockResolvedValue(null) } as never);
  const update = vi.spyOn(Season, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as never);
  expect((await action(season.id, { action: 'finals' })).status).toBe(409);
  expect(update).not.toHaveBeenCalled();
  expect((await action(season.id, { action: 'finals' })).status).toBe(200);
  expect(update.mock.calls[0]?.[1]).toMatchObject({
    $set: {
      phase: 'finals',
      ranking: expect.arrayContaining([expect.objectContaining({ place: 15 })]),
    },
  });
});

it('it should close only finished finals and detect a conflicting change', async () => {
  const row = new Season({ phase: 'league', name: 'Test' });
  vi.spyOn(Season, 'findOne').mockResolvedValue(row);
  vi.spyOn(Season, 'updateOne')
    .mockResolvedValueOnce({ modifiedCount: 1 } as never)
    .mockResolvedValue({ modifiedCount: 0 } as never);
  const body = { action: 'close' };
  const result = { team: 'Team', players: ['A', 'B', 'C'], losses: 1 };
  const read = vi.spyOn(finals, 'readResult').mockResolvedValueOnce(null).mockResolvedValue(result);
  expect((await action(row.id, body)).status).toBe(409);
  expect(read).not.toHaveBeenCalled();
  row.phase = 'finals';
  expect(await (await action(row.id, body)).json()).toEqual({ error: 'unfinished_finals' });
  expect((await action(row.id, body)).status).toBe(200);
  expect((await action(row.id, body)).status).toBe(409);
});

it('it should serialize a Mongoose championship in the panel and public archive without ratings', async () => {
  const result = { team: 'Wolves', players: ['A', 'B', 'C'], losses: 1 };
  const row = new Season({
    name: 'Winter',
    phase: 'closed',
    result,
    ranking: [
      { nick: 'Test', race: 'Orki', place: 1, rank: 'Master', wins: 40, losses: 0, points: 120 },
    ],
  });
  vi.spyOn(Season, 'findOne').mockResolvedValue(null);
  const sort = vi.fn().mockResolvedValue([row]);
  const query = vi.spyOn(Season, 'find').mockReturnValue({ sort } as never);
  const panel = await (await fetch(url, { headers })).json();
  expect(panel.closed[0].result).toEqual(result);
  const history = await (await fetch(url.replace('/admin/seasons', '/seasons/archive'))).json();
  expect(history[0].result).toEqual(result);
  expect(history[0].ranking[0].rank).toEqual('Master');
  expect(JSON.stringify(history)).not.toMatch(/mmr|deviation/i);
  expect(query).toHaveBeenLastCalledWith({ phase: 'closed' }, expect.any(String));
});

it('it should not start the finals while a lobby is active', async () => {
  const season = await Season.create({ name: 'Winter', phase: 'league' });
  const lobby = await Lobby.create({ roundId: season._id, number: 1, state: 'playing' });

  const finals = () =>
    fetch(url + '/' + season.id, {
      headers,
      method: 'POST',
      body: JSON.stringify({ action: 'finals' }),
    });

  expect(await (await finals()).json()).toEqual({ error: 'active_lobbies' });
  await Lobby.updateOne({ _id: lobby._id }, { $set: { state: 'finished' } });
  expect(await (await finals()).json()).toEqual({ error: 'too_few_players' });
});

it('it should release players when the running season is deleted', async () => {
  const season = await Season.create({ name: 'Winter', phase: 'league' });
  const lobby = await Lobby.create({ roundId: season._id, number: 1, state: 'draft' });
  await Reservation.create({ playerId: season._id, lobbyId: lobby._id });
  const response = await fetch(url + '/' + season.id, {
    headers,
    method: 'POST',
    body: JSON.stringify({ action: 'delete', name: 'Winter' }),
  });
  expect(response.status).toBe(200);
  expect((await Lobby.findById(lobby._id))?.state).toBe('cancelled');
  expect(await Reservation.countDocuments({})).toBe(0);
});
