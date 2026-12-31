import { once } from 'node:events';
import { expect, it, beforeEach, afterEach, vi } from 'vitest';
import { createApp } from '../../../src/app.js';
import { sessionSchema } from '@pzw/shared';
const user = { login: 'test', password: 'fake-password' };
const channels = vi.fn(async (_owner: string) => [
  { platform: 'youtube', channelId: 'test-channel', credentialRef: 'private' },
]);
let server: ReturnType<typeof createApp>;
let url: string;

beforeEach(async () => {
  server = createApp(() => true, user, true, channels);

  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('address');
  url = 'http://127.0.0.1:' + addr.port + '/api';
});

afterEach(async () => {
  vi.restoreAllMocks();

  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function post(path: string, cookie = '', data: unknown = {}) {
  return fetch(url + '/auth/' + path, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/json', 'x-pzw': '1' },
    body: JSON.stringify(data),
  });
}

async function login() {
  const response = await post('login', '', user);
  const raw = response.headers.get('set-cookie')!;
  expect(raw).toMatch(/HttpOnly/);
  expect(raw).toContain('SameSite=Strict');
  expect(raw).toContain('Secure');
  const cookie = raw.split(';')[0]!;
  const session = sessionSchema.parse(await response.json());
  return { cookie, session, authorization: 'Bearer ' + session.token };
}

it('it should require a matched cookie and token, restore the session and revoke both on logout', async () => {
  const { cookie, session, authorization } = await login();
  const path = url + '/admin/players';
  for (const headers of [
    {},
    { cookie },
    { authorization },
    { cookie, authorization: 'Bearer invalid' },
  ] as Record<string, string>[]) {
    expect((await fetch(path, { headers })).status).toBe(401);
  }
  expect(await (await post('session', cookie)).json()).toEqual(session);
  const result = await fetch(path, { headers: { cookie, authorization } });
  expect(result.status).toBe(200);
  expect((await result.json())[0]).toHaveProperty('mmr');
  expect((await post('logout', cookie)).status).toBe(204);
  expect((await post('session', cookie)).status).toBe(401);
  expect((await fetch(path, { headers: { cookie, authorization } })).status).toBe(401);
});

it('it should reject expired or replaced sessions and unrelated browser tokens', async () => {
  const first = await login();
  const second = await login();
  expect(
    (
      await fetch(url + '/admin/players', {
        headers: { cookie: first.cookie, authorization: second.authorization },
      })
    ).status,
  ).toBe(401);
  await post('login', first.cookie, user);
  expect((await post('session', first.cookie)).status).toBe(401);
  vi.spyOn(Date, 'now').mockReturnValue(second.session.expiresAt);
  expect((await post('session', second.cookie)).status).toBe(401);
});

it('it should reject untrusted requests and throttle invalid credentials', async () => {
  expect((await fetch(url + '/auth/login', { method: 'POST' })).status).toBe(403);
  for (let i = 0; i < 5; i++) {
    const response = await post('login', '', { ...user, password: 'bad' });
    expect(response.status).toBe(401);
    expect(response.headers.has('set-cookie')).toBe(false);
  }
  expect((await post('login', '', user)).status).toBe(429);
});

it('it should expose only public fields and reject unauthenticated writes', async () => {
  const res = await fetch(url + '/players');
  expect(Object.keys((await res.json())[0])).toEqual(['nick', 'race']);
  for (const path of ['/lobby', '/finals', '/admin/players'])
    expect((await fetch(url + path, { method: 'PATCH' })).status).toBe(401);
});

it('it should ignore client supplied owner ids and return only channel metadata', async () => {
  const path = url + '/admin/integrations?ownerId=000000000000000000000002';
  expect((await fetch(path)).status).toBe(401);
  const { cookie, authorization } = await login();
  const result = await fetch(path, { headers: { cookie, authorization } });
  expect(channels).toHaveBeenCalledWith('000000000000000000000001');
  expect(await result.json()).toEqual([{ platform: 'youtube', channelId: 'test-channel' }]);
});
