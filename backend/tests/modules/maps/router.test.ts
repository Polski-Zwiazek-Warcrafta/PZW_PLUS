import { once } from 'node:events';
import { it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { createApp } from '../../../src/app.js';
import { LeagueMap } from '../../../src/modules/maps/router.js';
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
  url = api + '/admin/maps';
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

function start(options: object) {
  return fetch(url, { headers, method: 'POST', body: JSON.stringify(options) });
}

it('it should restrict the library to administrators and reject malformed images', async () => {
  expect((await fetch(url)).status).toBe(401);
  expect((await start({ name: '  ', image: null })).status).toBe(400);
  expect((await start({ name: 'Test', image: 'data:image/jpeg;base64,/9j/AAAA' })).status).toBe(
    400,
  );
  expect((await fetch(url + '/bad', { headers, method: 'DELETE' })).status).toBe(400);
});

it('it should create a map without an image, list it and reject duplicate names', async () => {
  const map = new LeagueMap({ name: 'Test', image: null });
  vi.spyOn(LeagueMap, 'createIndexes').mockResolvedValue(undefined);
  vi.spyOn(LeagueMap, 'create')
    .mockResolvedValueOnce(map as never)
    .mockRejectedValue({ code: 11000 });
  const query = vi
    .spyOn(LeagueMap, 'find')
    .mockReturnValue({ sort: vi.fn().mockResolvedValue([map]) } as never);
  const data = { name: 'Test', image: null };
  const response = await start(data);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({ ...data, id: map.id });
  expect((await start(data)).status).toBe(409);
  expect(await (await fetch(url, { headers })).json()).toEqual([{ ...data, id: map.id }]);
  expect(query).toHaveBeenCalledWith({ archivedAt: null });
});

it('it should edit and archive only active maps', async () => {
  const map = new LeagueMap({ name: 'Test', image: null });
  vi.spyOn(LeagueMap, 'createIndexes').mockResolvedValue(undefined);
  vi.spyOn(LeagueMap, 'findOneAndUpdate').mockResolvedValueOnce(map).mockResolvedValue(null);
  const change = vi
    .spyOn(LeagueMap, 'updateOne')
    .mockResolvedValueOnce({ modifiedCount: 1 } as never)
    .mockResolvedValue({ modifiedCount: 0 } as never);
  const path = url + '/' + map.id;

  const edit = () =>
    fetch(path, { method: 'PUT', headers, body: JSON.stringify({ name: 'Test', image: null }) });

  expect((await edit()).status).toBe(200);
  expect((await fetch(path, { headers, method: 'DELETE' })).status).toBe(200);
  expect(change).toHaveBeenCalledWith(
    { _id: map.id, archivedAt: null },
    { $set: { archivedAt: expect.any(Date) } },
  );
  expect((await edit()).status).toBe(404);
  expect((await fetch(path, { headers, method: 'DELETE' })).status).toBe(404);
});
