import { once } from 'node:events';
import { it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { createApp } from '../../../src/app.js';
import { Season } from '../../../src/modules/seasons/router.js';
const credentials = { login: 'demo', password: 'fake' };
const server = createApp(() => true, credentials);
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
