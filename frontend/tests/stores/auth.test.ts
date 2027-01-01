import { defaultSettings } from '@pzw/shared';
import { it, expect, vi, afterEach } from 'vitest';
import { createPinia } from 'pinia';
import { useAuth } from '../../src/stores/auth';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('it should restore the session in memory, attach the bearer token and expire it', async () => {
  vi.useFakeTimers();
  const store = useAuth(createPinia());
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ token: 'sample-token', role: 'superadmin', expiresAt: Date.now() + 1000 }),
    )
    .mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal('fetch', request);
  await store.restore();
  expect(store.authenticated).toBe(true);
  await store.players();
  expect(request).toHaveBeenLastCalledWith(
    '/api/admin/players',
    expect.objectContaining({ headers: { Authorization: 'Bearer sample-token' } }),
  );
  expect(JSON.stringify(localStorage)).not.toContain('sample-token');
  vi.advanceTimersByTime(1001);
  expect(store.session).toBeNull();
  await expect(store.players()).rejects.toThrow('Unauthorized');
});

it('it should clear revoked sessions after an unauthorized response', async () => {
  const store = useAuth(createPinia());
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ token: 'token', role: 'superadmin', expiresAt: Date.now() + 60000 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 })),
  );
  await store.restore();
  await expect(store.players()).rejects.toThrow();
  expect(store.authenticated).toBe(false);
});

it('it should prevent a stale restore from undoing logout', async () => {
  const store = useAuth(createPinia());
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(promise)
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  const pending = store.restore();
  await store.logout();
  resolve(Response.json({ token: 'stale', role: 'superadmin', expiresAt: Date.now() + 60000 }));
  await pending;
  expect(store.session).toBeNull();
});

it('it should use the current session to start a season and report a conflict', async () => {
  const auth = useAuth(createPinia());
  auth.session = { role: 'superadmin', expiresAt: Date.now() + 1000, token: 'example' };
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ active: null }))
    .mockResolvedValueOnce(new Response(null, { status: 409 }));
  vi.stubGlobal('fetch', request);
  expect((await auth.seasonPanel()).active).toBeNull();
  const body = { name: 'Test', finalists: 15, minimumGames: 40 };
  await expect(auth.startSeason(body)).rejects.toThrow('active_season');
  expect(request).toHaveBeenLastCalledWith(
    '/api/admin/seasons',
    expect.objectContaining({ method: 'POST', body: JSON.stringify(body) }),
  );
});

it('it should authorize season transitions and settings updates', async () => {
  const auth = useAuth(createPinia());
  auth.session = { role: 'superadmin', expiresAt: Date.now() + 1000, token: 'example' };
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json(defaultSettings))
    .mockResolvedValueOnce(Response.json(defaultSettings))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  vi.stubGlobal('fetch', request);
  await auth.settings();
  await auth.saveSettings(defaultSettings);
  await auth.changeSeason('key', { action: 'finals' });
  expect(request).toHaveBeenLastCalledWith(
    '/api/admin/seasons/key',
    expect.objectContaining({
      method: 'POST',
      headers: expect.objectContaining({ Authorization: 'Bearer example' }),
    }),
  );
});

it('it should use authenticated requests to manage the map library', async () => {
  const auth = useAuth(createPinia());
  auth.session = { role: 'superadmin', expiresAt: Date.now() + 1000, token: 'example' };
  const data = { name: 'Map', image: null };
  const row = { ...data, id: 'a'.repeat(24) };
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json(row))
    .mockResolvedValueOnce(Response.json(row))
    .mockResolvedValueOnce(Response.json({ ok: true }));
  vi.stubGlobal('fetch', request);
  await auth.maps();
  await auth.saveMap(data);
  await auth.saveMap(data, row.id);
  await auth.removeMap(row.id);

  expect(request.mock.calls.map((args) => args[1].method)).toEqual([
    'GET',
    'POST',
    'PUT',
    'DELETE',
  ]);
});

it('it should send league requests to their addresses', async () => {
  const auth = useAuth(createPinia());
  auth.session = { role: 'superadmin', expiresAt: Date.now() + 1000, token: 'example' };
  const list = { season: null, editable: true, matches: [] };
  const request = vi.fn(async (path: string) =>
    Response.json(path.includes('matches') ? list : []),
  );
  vi.stubGlobal('fetch', request);
  const input = { nick: 'A', race: 'Orki' as const, mmr: 1000, deviation: 100 };
  await auth.integrations();
  await auth.connectChannel('twitch', 'krolu');
  await auth.disconnectChannel('youtube');
  await auth.matches();
  await auth.setWinner('1', 'B');
  await auth.setWinner('1', null);
  await auth.removeMatch('1');
  await auth.savePlayer(input);
  await auth.savePlayer(input, '2');
  await auth.playerChanges('2');
  await auth.unlinkAccount('2', '3');
  await auth.removePlayer('2');
  const calls = request.mock.calls as unknown as [string, RequestInit][];

  expect(calls.map(([path, options]) => options.method + ' ' + path.slice(11))).toEqual([
    'GET integrations',
    'PUT integrations/twitch',
    'DELETE integrations/youtube',
    'GET matches',
    'PUT matches/1/winner',
    'DELETE matches/1/winner',
    'DELETE matches/1',
    'POST players',
    'PUT players/2',
    'GET players/2/changes',
    'DELETE players/2/accounts/3',
    'DELETE players/2',
  ]);

  expect(calls[4]![1].body).toBe('{"winner":"B"}');
  expect(calls[5]![1].body).toBeUndefined();
});

it.each([
  [409, 'taken', 'taken'],
  [404, 'missing_lobby', 'missing_lobby'],
  [409, 'something', 'conflict'],
  [404, 'something', 'Unavailable'],
])('it should pass on only known refusals (%i %s)', async (status, error, expected) => {
  const auth = useAuth(createPinia());
  auth.session = { role: 'superadmin', expiresAt: Date.now() + 1000, token: 'example' };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ error }, { status })));
  await expect(auth.matches()).rejects.toThrow(expected);
});
