import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useAuth } from '../../src/stores/auth';
import { useLobby } from '../../src/stores/lobby';
import { receive } from '../support/live';

const signup = {
  id: 'a'.repeat(24),
  nick: 'Kobold91',
  platform: 'twitch',
  isNew: true,
  lobby: null,
  games: 0,
  winRatio: null,
};
const player = { nick: 'Kobold91', race: 'Orki', mmr: 1000, deviation: 200 } as const;

function lobby(open: boolean, sequence = 1) {
  return {
    season: { name: 'Sezon 01', phase: 'league' },
    round: { sequence, open, map: null },
    signups: [{ ...signup, link: 'https://www.twitch.tv/kobold91', player: null }],
    lobbies: [],
    editor: null,
    chat: 'connected',
    youtube: 'off',
  };
}

let respond: (path: string, options?: RequestInit) => Response | Promise<Response>;

beforeEach(() => {
  setActivePinia(createPinia());
  respond = () => Response.json(lobby(false));

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, options?: RequestInit) =>
      path.endsWith('/auth/session')
        ? Response.json({ role: 'superadmin', token: 't', expiresAt: Date.now() + 60000 })
        : path.endsWith('/auth/logout')
          ? new Response(null, { status: 204 })
          : respond(path, options),
    ),
  );
});

afterEach(() => {
  useLobby().disconnect();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('it should drop account links from the public lobby', async () => {
  const store = useLobby();
  await store.load();
  expect(fetch).toHaveBeenLastCalledWith('/api/lobby', expect.anything());
  expect(store.state?.signups[0]).toEqual({ ...signup, link: null, player: null });
  expect(store.state).toMatchObject({ editor: null, chat: 'off' });
  expect(store.locked).toBe(false);
});

it('it should lock the panel only while the streamer watches open signups', async () => {
  await useAuth().restore();
  const store = useLobby();
  respond = () => Response.json(lobby(true));
  await store.load();
  expect(store.locked).toBe(false);
  store.connect();
  await flushPromises();
  expect(store.locked).toBe(true);
  store.disconnect();
  expect(store.locked).toBe(false);
});

it('it should refresh the list after every change at once and stop after leaving', async () => {
  vi.useFakeTimers();
  const store = useLobby();
  store.connect();
  await vi.advanceTimersByTimeAsync(6000);
  expect(fetch).toHaveBeenCalledOnce();
  receive('changed', 'lobby');
  receive('changed', 'league');
  expect(fetch).toHaveBeenCalledTimes(3);
  store.disconnect();
  receive('changed', 'lobby');
  await vi.advanceTimersByTimeAsync(9000);
  expect(fetch).toHaveBeenCalledTimes(3);
});

it('it should send every change with the session and adopt the returned lobby', async () => {
  await useAuth().restore();
  const store = useLobby();
  respond = () => Response.json(lobby(true, 2));
  expect(await store.start()).toBe(true);
  expect(store.state?.round).toEqual({ sequence: 2, open: true, map: null });
  await store.close();
  await store.add({ player });
  await store.savePlayer(signup.id, player);
  await store.remove(signup.id);
  await store.reset();
  const calls = vi.mocked(fetch).mock.calls.slice(1);

  expect(calls.map(([path, options]) => options?.method + ' ' + path)).toEqual([
    'POST /api/admin/lobby/start',
    'POST /api/admin/lobby/close',
    'POST /api/admin/lobby/signups',
    'PUT /api/admin/lobby/signups/' + signup.id + '/player',
    'DELETE /api/admin/lobby/signups/' + signup.id,
    'DELETE /api/admin/lobby/signups',
  ]);

  expect(calls[2]?.[1]?.body).toBe(JSON.stringify({ player }));
});

it.each([
  [409, { error: 'listening' }, 'Najpierw zakończ zapisy.'],
  [409, { error: 'duplicate' }, 'Lista zmieniła się'],
  [409, { error: 'no_league_season' }, 'Zapisy wymagają sezonu'],
  [409, { error: 'taken' }, 'Ta osoba jest już w innym lobby.'],
  [404, { error: 'missing_lobby' }, 'Tego lobby już nie ma.'],
  [400, {}, 'Sprawdź dane gracza.'],
  [500, {}, 'Nie udało się zapisać zmian.'],
])('it should explain a %i response with %j', async (status, body, copy) => {
  await useAuth().restore();
  const store = useLobby();
  respond = (_path, options) =>
    options?.method === 'GET' ? Response.json(lobby(false)) : Response.json(body, { status });
  expect(await store.reset()).toBe(false);
  expect(store.error).toContain(copy);
  expect(store.pending).toBe(false);
  await flushPromises();
  expect(store.state?.signups).toHaveLength(1);
});

it('it should ignore a stale refresh that finishes after a change', async () => {
  await useAuth().restore();
  const store = useLobby();
  let finish!: (value: Response) => void;
  respond = (_path, options) =>
    options?.method === 'GET'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : Response.json(lobby(true, 2));
  const refresh = store.load();
  await store.start();
  finish(Response.json(lobby(false, 1)));
  await refresh;
  expect(store.state?.round).toEqual({ sequence: 2, open: true, map: null });
});

it('it should keep the last list after a failed refresh and clear it on logout', async () => {
  await useAuth().restore();
  const store = useLobby();
  await store.load();
  respond = () => new Response(null, { status: 503 });
  await store.load();
  expect(store.failed).toBe(true);
  expect(store.state).not.toBeNull();
  await useAuth().logout();
  await flushPromises();
  expect(store.state).toBeNull();
});

it('it should send lobby actions and draw a map', async () => {
  await useAuth().restore();
  const store = useLobby();
  respond = (path) => Response.json(path.endsWith('/wheel') ? [] : lobby(false));
  expect(await store.wheel()).toEqual([]);
  respond = () => Response.json(lobby(false));
  await store.draw();
  await store.refillWheel();
  await store.addLobby();
  await store.edit('1');
  await store.cancelEdit('1');
  await store.approve('1', true);
  await store.accept('1');
  await store.win('1', 'B');
  await store.removeLobby('1');
  const calls = vi.mocked(fetch).mock.calls.slice(2);

  expect(calls.map(([path, options]) => options?.method + ' ' + String(path).slice(16))).toEqual([
    'POST /wheel',
    'DELETE /wheel',
    'POST /lobbies',
    'POST /lobbies/1/edit',
    'DELETE /lobbies/1/edit',
    'POST /lobbies/1/approve',
    'POST /lobbies/1/accept',
    'POST /lobbies/1/result',
    'DELETE /lobbies/1',
  ]);

  expect(calls[5]?.[1]?.body).toBe('{"accept":true}');
  expect(calls[7]?.[1]?.body).toBe('{"winner":"B"}');
});

it('it should save quick selections one after another', async () => {
  await useAuth().restore();
  const store = useLobby();
  let running = 0;

  respond = async () => {
    expect(++running).toBe(1);
    await Promise.resolve();
    running--;
    return Response.json(lobby(false));
  };

  const players = ['a', 'b', 'c'];
  const results = await Promise.all(players.map((name) => store.select('1', name, true)));
  expect(results).toEqual([true, true, true]);

  expect(
    vi
      .mocked(fetch)
      .mock.calls.slice(1)
      .map(([, options]) => JSON.parse(String(options?.body)).playerId),
  ).toEqual(players);
});

it('it should read a change announced during an own save right after it', async () => {
  await useAuth().restore();
  const store = useLobby();
  store.connect();
  await flushPromises();
  vi.mocked(fetch).mockClear();
  const saving = store.start();
  receive('changed', 'lobby');
  expect(fetch).toHaveBeenCalledOnce();
  await saving;
  await flushPromises();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(vi.mocked(fetch).mock.lastCall![0]).toBe('/api/admin/lobby');
});
