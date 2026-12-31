import { once } from 'node:events';
import { it, expect, vi, beforeAll, afterAll, afterEach } from 'vitest';
import { createApp } from '../../../src/app.js';
import { Revision, matchRules } from '../../../src/modules/settings/router.js';
import { defaultSettings } from '@pzw/shared';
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
  url = api + '/admin/settings';
});

afterEach(() => {
  vi.restoreAllMocks();
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

function start(options: object) {
  return fetch(url, { headers, method: 'POST', body: JSON.stringify(options) });
}

it('it should protect settings and validate scoring before saving', async () => {
  expect((await fetch(url)).status).toBe(401);
  expect((await start({ ...defaultSettings, ranks: [] })).status).toBe(400);
});

it('it should preserve scoring versions and reject stale edits', async () => {
  const sort = vi
    .fn()
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null)
    .mockResolvedValue({ settings: { ...defaultSettings, version: 1, win: 5 } });
  vi.spyOn(Revision, 'findOne').mockReturnValue({ sort } as never);
  const insert = vi.spyOn(Revision, 'create').mockResolvedValue({} as never);
  const first = await (await fetch(url, { headers })).json();
  const before = matchRules(first);
  const second = await (await start({ ...first, win: 5 })).json();
  expect(second.version).toBe(1);
  expect(matchRules(second).win).toBe(5);
  expect(before).toEqual({ version: '0', win: 3, bonus: 4, loss: -1 });
  expect((await start(first)).status).toBe(409);
  expect(insert).toHaveBeenCalledOnce();
});

it('it should publish only community links', async () => {
  vi.spyOn(Revision, 'findOne').mockReturnValue({ sort: vi.fn().mockResolvedValue(null) } as never);
  expect(await (await fetch(url.replace('/admin/settings', '/community'))).json()).toEqual(
    defaultSettings.links,
  );
});
