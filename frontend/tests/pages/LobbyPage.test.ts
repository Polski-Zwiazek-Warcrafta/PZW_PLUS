import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { AdminLobby } from '@pzw/shared';
import LobbyPage from '../../src/pages/LobbyPage.vue';
import { useAuth } from '../../src/stores/auth';
import { candidate, card, editor, lobby as sample, signup, useDialogs } from '../support/data';

useDialogs();

const { id } = signup;
const player = { nick: 'Kobold91', race: 'Orki', mmr: 1000, deviation: 200 } as const;
const base = { round: null, signups: [] } satisfies Partial<AdminLobby>;
const wheel = [{ id: card.map!.id, name: 'Feralas' }];
let state: AdminLobby;
let session: boolean;
let failing: boolean;

beforeEach(() => {
  session = true;
  failing = false;
  state = { ...sample, ...base };

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, options?: RequestInit) => {
      if (path.endsWith('/auth/session')) {
        return session
          ? Response.json({ role: 'superadmin', token: 't', expiresAt: Date.now() + 60000 })
          : new Response(null, { status: 401 });
      }
      if (failing) return new Response(null, { status: 500 });
      const method = options?.method ?? 'GET';
      if (path.endsWith('/players')) return Response.json([]);
      if (path.endsWith('/wheel') && method === 'GET') return Response.json(wheel);
      const sequence = state.round?.sequence ?? 0;
      const round = { sequence, open: false, map: null };
      if (path.endsWith('/start')) {
        state = { ...state, round: { ...round, sequence: sequence + 1, open: true }, signups: [] };
      } else if (path.endsWith('/close')) state = { ...state, round };
      else if (path.endsWith('/wheel') && method === 'POST')
        state = { ...state, round: { ...round, map: card.map } };
      else if (path.endsWith('/lobbies')) state = { ...state, editor };
      else if (path.endsWith('/edit')) state = { ...state, editor: null };
      else if (path.endsWith('/result') || (path.includes('/lobbies/') && method === 'DELETE')) {
        state = { ...state, lobbies: [], editor: null };
      } else if (path.includes('/signups') && method === 'DELETE')
        state = { ...state, signups: [] };
      else if (path.includes('/signups')) {
        state = {
          ...state,
          round: { ...round, sequence: sequence || 1 },
          signups: [{ ...signup, isNew: false, player }],
        };
      }
      return Response.json(state);
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function render() {
  const pinia = createPinia();
  await useAuth(pinia).restore();
  const page = mount(LobbyPage, {
    global: { plugins: [pinia], stubs: { RouterLink: RouterLinkStub } },
  });
  await flushPromises();
  return page;
}

async function fill(page: Awaited<ReturnType<typeof render>>) {
  await page.get('select').setValue('Orki');
  await page.get('[name=mmr]').setValue(1000);
  await page.get('[name=deviation]').setValue(200);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
}

it('it should show the first empty round, listen for signups and close them', async () => {
  const page = await render();
  expect(page.get('.bar').text()).toContain('Mapa do wylosowania');
  expect(page.text()).not.toContain('Tura');
  expect(page.text()).toContain('Lista zgłoszeń jest pusta');
  expect(page.text()).toContain('Czas na pierwsze lobby');
  await page.get('.control button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Oczekiwanie na pierwsze zgłoszenie');
  expect(page.get('.status strong').text()).toBe('0 zgłoszeń');

  expect(page.findAll('button:not([disabled])').map((b) => b.text())).toEqual(['Zakończ zapisy']);

  await page.get('.control button').trigger('click');
  await flushPromises();
  expect(page.get('.bar').text()).toContain('Zapisy zamknięte　/　Lista pusta');
  page.unmount();
});

it('it should show the live table while listening', async () => {
  state = { ...state, round: { sequence: 2, open: true, map: null }, signups: [signup] };
  const page = await render();
  expect(page.get('.status strong').text()).toBe('1 zgłoszenie');
  expect(page.get('tbody').text()).toContain('Kobold91');
  expect(page.findAll('button:not([disabled])')).toHaveLength(1);
  page.unmount();
});

it('it should create a profile from a chat signup', async () => {
  state = { ...state, round: { sequence: 1, open: false, map: null }, signups: [signup] };
  const page = await render();
  await page.get('.create').trigger('click');
  expect(page.get('dialog').text()).toContain('twitch.tv/kobold91');
  await fill(page);
  expect(fetch).toHaveBeenCalledWith(
    '/api/admin/lobby/signups/' + id + '/player',
    expect.objectContaining({ method: 'PUT', body: JSON.stringify(player) }),
  );
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('li').text()).toContain('0 gier');
  page.unmount();
});

it('it should add an unknown player by hand through a new profile', async () => {
  const page = await render();
  await page.get('.blank button').trigger('click');
  await flushPromises();
  await page.get('[name=search]').setValue('Kobold91');
  await page.get('[role=option]').trigger('click');
  expect(page.get('dialog h2').text()).toBe('Dodaj gracza');
  expect(page.get<HTMLInputElement>('[name=nick]').element.value).toBe('Kobold91');
  await fill(page);
  expect(fetch).toHaveBeenCalledWith(
    '/api/admin/lobby/signups',
    expect.objectContaining({ method: 'POST', body: JSON.stringify({ player }) }),
  );
  expect(page.findAll('li')).toHaveLength(1);
  page.unmount();
});

it('it should confirm removing one signup and resetting the list', async () => {
  state = { ...state, round: { sequence: 1, open: false, map: null }, signups: [signup] };
  const page = await render();
  await page.get('.remove').trigger('click');
  expect(page.get('dialog').text()).toContain('Profil i historia gier pozostaną bez zmian.');
  await page.get('dialog .actions button').trigger('click');
  expect(page.find('dialog').exists()).toBe(false);
  await page.get('.reset').trigger('click');
  expect(page.get('dialog').text()).toContain('Wyczyścić listę zgłoszonych graczy?');
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Lista zgłoszeń jest pusta');
  expect(page.get('.reset').attributes('disabled')).toBeDefined();
  page.unmount();
});

it('it should keep the dialog open with an explanation after a failed change', async () => {
  state = { ...state, round: { sequence: 1, open: false, map: null }, signups: [signup] };
  const page = await render();
  await page.get('.remove').trigger('click');
  failing = true;
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain('Nie udało się zapisać zmian');
  page.unmount();
});

it.each([
  [null, 'Najpierw utwórz sezon'],
  [{ name: 'Sezon 01', phase: 'finals' }, 'Trwają finały'],
] as const)('it should block signups for the season %j', async (season, copy) => {
  state = { ...state, season };
  const page = await render();
  expect(page.text()).toContain(copy);
  expect(page.findAll('button:not([disabled])')).toHaveLength(0);
  page.unmount();
});

it('it should give players a read-only lobby', async () => {
  session = false;
  state = { ...state, round: { sequence: 1, open: true, map: null }, signups: [signup] };
  const page = await render();
  expect(page.get('header').text()).toContain('Sezon 01');
  expect(page.get('header').text()).toContain('Zapisy otwarte　/　1 zgłoszenie');
  expect(page.text()).toContain('Napisz !join na czacie transmisji');
  expect(page.findAll('button')).toHaveLength(0);
  page.unmount();
});

it('it should retry after the first request fails', async () => {
  failing = true;
  const page = await render();
  expect(page.get('h1').text()).toBe('Lobby');
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać lobby.');
  failing = false;
  await page.get('button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Czas na pierwsze lobby');
  page.unmount();
});

function called(path: string, method: string, body?: object) {
  expect(fetch).toHaveBeenCalledWith(
    '/api/admin/lobby' + path,
    expect.objectContaining({ method, ...(body ? { body: JSON.stringify(body) } : {}) }),
  );
}

it('it should warn about a missing chat connection while listening', async () => {
  state = { ...state, round: { sequence: 1, open: true, map: null }, chat: 'missing' };
  const page = await render();
  expect(page.get('.offline').text()).toContain('Twitch: nie znaleziono kanału');
  page.unmount();
});

it('it should create a lobby in the squad editor and cancel it', async () => {
  state = { ...sample, editor: null };
  const page = await render();
  await page.get('.new-lobby').trigger('click');
  await flushPromises();
  expect(page.get('h1').text()).toBe('Wybór graczy');
  await page.get('.check').trigger('click');
  await flushPromises();
  called('/lobbies/' + editor.id + '/selection', 'PUT', {
    playerId: editor.candidates[0]!.playerId,
    selected: true,
  });
  await page.get('.cancel').trigger('click');
  await flushPromises();
  called('/lobbies/' + editor.id + '/edit', 'DELETE');
  expect(page.text()).toContain('Czas na pierwsze lobby');
  page.unmount();
});

it('it should create a missing profile without leaving the squad editor', async () => {
  const fresh = candidate('Kobold91', { playerId: null, signupId: id });
  state = { ...sample, editor: { ...editor, candidates: [fresh] } };
  const page = await render();
  await page.get('.fresh button').trigger('click');
  expect(page.get('dialog').text()).toContain('twitch.tv/kobold91');
  await fill(page);
  called('/signups/' + id + '/player', 'PUT', player);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.get('h1').text()).toBe('Wybór graczy');
  page.unmount();
});

it('it should confirm a result and remove the finished lobby', async () => {
  state = { ...sample, lobbies: [card] };
  const page = await render();
  await page.findAll('.card footer button')[1]!.trigger('click');
  expect(page.get('dialog').text()).toContain('Lobby 01　/　Feralas');
  expect(page.get('dialog').text()).toContain('Drużyna B　/　Dan　/　Ewa　/　Fil');
  expect(page.get('dialog').text()).toContain('Wygrani +4 pkt　/　Przegrani −1 pkt');
  expect(fetch).not.toHaveBeenCalledWith(expect.stringContaining('/result'), expect.anything());
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  called('/lobbies/' + card.id + '/result', 'POST', { winner: 'B' });
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.find('.card').exists()).toBe(false);
  page.unmount();
});

it('it should accept or remove a paused lobby', async () => {
  state = { ...sample, lobbies: [{ ...card, paused: true }] };
  const page = await render();
  await page.get('.card .accept').trigger('click');
  await flushPromises();
  called('/lobbies/' + card.id + '/accept', 'POST');
  await page.get('.card .drop').trigger('click');
  expect(page.get('dialog h2').text()).toBe('Usunąć Lobby 01?');
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  called('/lobbies/' + card.id, 'DELETE');
  expect(page.find('.card').exists()).toBe(false);
  page.unmount();
});

it('it should hide the drawn map on the page until the wheel stops', async () => {
  state = { ...sample };
  const page = await render();
  expect(page.get('.map-card').text()).toContain('Do wylosowania');
  await page.get('.map-card button').trigger('click');
  await flushPromises();
  vi.useFakeTimers();
  await page.get('dialog .primary').trigger('click');
  await vi.advanceTimersByTimeAsync(1000);
  called('/wheel', 'POST');
  expect(page.get('.map-card').text()).toContain('Do wylosowania');
  await vi.advanceTimersByTimeAsync(3000);
  expect(page.get('.map-card').text()).toContain('Feralas');
  await page.get('dialog .primary').trigger('click');
  expect(page.find('dialog').exists()).toBe(false);
  page.unmount();
});

it('it should reveal the map when the wheel is closed early', async () => {
  state = { ...sample };
  const page = await render();
  await page.get('.map-card button').trigger('click');
  await flushPromises();
  await page.get('dialog .primary').trigger('click');
  await flushPromises();
  await page.get('dialog header button').trigger('click');
  expect(page.get('.map-card').text()).toContain('Feralas');
  page.unmount();
});

it('it should show active lobbies and the map to players without ratings', async () => {
  session = false;
  state = { ...sample, round: { sequence: 2, open: false, map: card.map }, lobbies: [card] };
  const page = await render();
  expect(page.get('header').text()).toContain('1 aktywne lobby');
  expect(page.get('.map-card').text()).toContain('Feralas');
  expect(page.get('.card').text()).toContain('Mecz w toku');
  expect(page.text()).not.toContain('1650');
  expect(page.findAll('button')).toHaveLength(0);
  page.unmount();
});

it('it should refill the wheel and read the full list of maps again', async () => {
  state = { ...sample };
  const page = await render();
  await page.get('.map-card button').trigger('click');
  await flushPromises();
  await page.get('dialog .refill').trigger('click');
  await flushPromises();
  called('/wheel', 'DELETE');
  expect(page.get('dialog [role=status]').text()).toContain('Koło jest pełne');
  const reads = vi
    .mocked(fetch)
    .mock.calls.filter(
      ([path, options]) => String(path).endsWith('/wheel') && (options?.method ?? 'GET') === 'GET',
    );
  expect(reads).toHaveLength(2);
  page.unmount();
});

it('it should link a signup to an existing player and return to the form on demand', async () => {
  const queued = { id: 'd'.repeat(24), nick: 'Wiking', platform: 'twitch', queued: false };
  const plain = vi.mocked(fetch).getMockImplementation()!;

  vi.mocked(fetch).mockImplementation(async (path, options) =>
    String(path).endsWith('/players')
      ? Response.json([{ ...queued, games: 0, winRatio: null }])
      : plain(path, options),
  );

  state = { ...sample };
  const page = await render();
  await page.get('li button').trigger('click');
  await page.get('dialog .links button').trigger('click');
  await flushPromises();
  await page.findAll('dialog .actions button')[0]!.trigger('click');
  expect(page.get('dialog h2').text()).toBe('Dodaj gracza');
  await page.get('dialog .links button').trigger('click');
  await flushPromises();
  await page.get('[name=search]').setValue('wik');
  await page.get('[role=option]').trigger('click');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  called('/signups/' + id + '/link', 'PUT', { playerId: queued.id });
  expect(page.find('dialog').exists()).toBe(false);
  page.unmount();
});

it.each([
  ['connected', 'connected', 'Twitch　/　YouTube', 0],
  ['connected', 'waiting', 'Twitch　/　YouTube: brak transmisji', 1],
  ['off', 'connected', '/　YouTube', 0],
  ['off', 'off', 'Brak połączonego czatu', 1],
] as const)(
  'it should list the chats while listening: %s and %s',
  async (chat, youtube, copy, offline) => {
    state = { ...state, round: { sequence: 1, open: true, map: null }, chat, youtube };
    const page = await render();
    const text = page.get('.status small').text();
    expect(text).toContain(copy);
    expect(text.includes('Twitch')).toBe(chat === 'connected');
    expect(page.findAll('.status .offline')).toHaveLength(offline);
    page.unmount();
  },
);

it('it should send the swapped sides and the return to the automatic split', async () => {
  const rated = [...'123456'].map((letter) => ({
    id: letter.repeat(24),
    nick: 'P' + letter,
    race: 'Orki' as const,
    mmr: 1000,
    rank: 'A',
  }));
  const sides = { teamA: rated.slice(0, 3), teamB: rated.slice(3), manual: true };
  const balance = { level: 'even' as const, side: null };
  state = { ...sample, editor: { ...editor, ...sides, balance } };
  const page = await render();
  await page.findAll('.player')[0]!.trigger('click');
  await page.findAll('.player')[5]!.trigger('click');
  await flushPromises();
  const order = [5, 1, 2, 3, 4, 0].map((i) => rated[i]!.id);
  called('/lobbies/' + editor.id + '/order', 'PUT', { order });
  await page.get('.automatic').trigger('click');
  await flushPromises();
  called('/lobbies/' + editor.id + '/order', 'PUT', { order: null });
  page.unmount();
});
