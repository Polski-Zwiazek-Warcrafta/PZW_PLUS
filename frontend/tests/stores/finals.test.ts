import { flushPromises } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useAuth } from '../../src/stores/auth';
import { useFinals } from '../../src/stores/finals';
import { finals, id } from '../support/data';
import { receive } from '../support/live';

const request = vi.fn<(path: string, options: RequestInit) => Promise<Response>>();

beforeEach(() => {
  setActivePinia(createPinia());

  request.mockReset().mockImplementation(async () => Response.json(finals));

  vi.stubGlobal('fetch', request);
});

afterEach(() => {
  useFinals().disconnect();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function signIn() {
  useAuth().session = { role: 'superadmin', expiresAt: Date.now() + 60000, token: 't' };
}

it('it should give viewers only the public results', async () => {
  const store = useFinals();
  await store.load();
  expect(request.mock.calls[0]![0]).toBe('/api/finals');
  expect(store.state).not.toHaveProperty('candidates');
  expect(store.state?.teams[0]?.players[0]).toEqual({ nick: 'Ala', race: 'Orki' });
});

it('it should send every change to its address and adopt the answer', async () => {
  signIn();
  const store = useFinals();
  const teams = finals.teams.map(({ name, players }) => ({
    name,
    players: players.map((p) => p.id),
  }));
  expect(await store.saveTeams({ teams })).toBe('');
  await store.setWinner(id('b'), 'A');
  await store.setWinner(id('b'), null, true);
  await store.setMap(id('b'), id('d'));
  await store.setMap(id('b'), null);
  expect(store.state).toEqual(finals);

  expect(
    request.mock.calls.map(([path, { method, body }]) => [method, path.slice(17), body]),
  ).toEqual([
    ['PUT', '/teams', JSON.stringify({ teams })],
    ['PUT', `/matches/${id('b')}/winner`, '{"winner":"A","discard":false}'],
    ['PUT', `/matches/${id('b')}/winner`, '{"winner":null,"discard":true}'],
    ['PUT', `/matches/${id('b')}/map`, JSON.stringify({ map: id('d') })],
    ['PUT', `/matches/${id('b')}/map`, '{"map":null}'],
  ]);
});

it.each([
  ['final_order', 'Wpisuj gry finału po kolei.'],
  ['missing_map', 'Tej mapy już nie ma. Wybierz inną.'],
  ['something', 'Nie udało się zapisać zmian. Spróbuj ponownie.'],
  ['later_results', ''],
])('it should explain the refusal %s and refresh the results', async (error, copy) => {
  signIn();
  const store = useFinals();

  request.mockImplementationOnce(async () => Response.json({ error }, { status: 409 }));

  const reason = await store.setWinner(id('b'), 'A');
  expect(reason).toBe(error === 'something' ? 'conflict' : error);
  expect(store.error).toBe(copy);
  await flushPromises();
  expect(store.state).toEqual(finals);
});

it('it should save one change at a time', async () => {
  signIn();
  const store = useFinals();
  const first = store.setWinner(id('b'), 'A');
  expect(await store.setWinner(id('b'), 'B')).toBe('pending');
  expect(await first).toBe('');
  expect(request).toHaveBeenCalledOnce();
});

it('it should refresh after changes, keep old results offline and drop them after logout', async () => {
  vi.useFakeTimers();
  signIn();
  const store = useFinals();
  store.connect();
  await vi.advanceTimersByTimeAsync(0);
  request.mockRejectedValueOnce(new Error());
  receive('changed', 'lobby');
  expect(request).toHaveBeenCalledOnce();
  receive('changed', 'league');
  await vi.advanceTimersByTimeAsync(0);
  expect(store.failed).toBe(true);
  expect(store.state).toEqual(finals);
  useAuth().session = null;
  await vi.advanceTimersByTimeAsync(0);
  expect(store.state).not.toHaveProperty('candidates');
  store.disconnect();
  const calls = request.mock.calls.length;
  receive('changed', 'league');
  await vi.advanceTimersByTimeAsync(9000);
  expect(request).toHaveBeenCalledTimes(calls);
});

it('it should read a change announced during an own save right after it', async () => {
  signIn();
  const store = useFinals();
  store.connect();
  await flushPromises();
  const saving = store.setWinner(id('b'), 'A');
  receive('changed', 'league');
  expect(request).toHaveBeenCalledTimes(2);
  await saving;
  await flushPromises();
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[2]![1].method ?? 'GET').toBe('GET');
});
