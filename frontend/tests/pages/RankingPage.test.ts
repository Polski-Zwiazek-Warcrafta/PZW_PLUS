import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, type Pinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createMemoryHistory, type Router } from 'vue-router';
import RankingPage from '../../src/pages/RankingPage.vue';
import { receive } from '../support/live';
import { makeRouter } from '../../src/router';
import { useAuth } from '../../src/stores/auth';
import { player, standing, useDialogs } from '../support/data';

useDialogs();

const second = { ...standing, id: 'b'.repeat(24), place: 2, nick: 'Rezun', kind: 'PKT' };
const ranking = { season: 'Sezon 01', finalists: 15, ranks: ['BM'], rows: [standing, second] };
const archive = [
  {
    name: 'Winter',
    id: '1',
    minimumGames: 12,
    result: { team: 'Blue', players: ['A', 'B', 'C'], losses: 1 },
    ranking: [
      { place: 1, nick: 'Test', race: 'Orki', points: 4, rank: 'King', wins: 12, losses: 0 },
    ],
  },
];
let pinia: Pinia;
let router: Router;
let answer: (path: string, options?: RequestInit) => Response;

beforeEach(() => {
  pinia = createPinia();
  router = makeRouter(createMemoryHistory());
  answer = (path) => Response.json(path.endsWith('archive') ? archive : ranking);

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, options?: RequestInit) => answer(path, options)),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function render(props = {}) {
  const page = mount(RankingPage, {
    props,
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  });
  await flushPromises();
  return page;
}

function signIn() {
  useAuth(pinia).session = { role: 'superadmin', token: 't', expiresAt: Date.now() + 60000 };
}

it('it should show the current season without ratings and search it with the shortcut', async () => {
  const page = await render();
  expect(fetch).toHaveBeenCalledWith('/api/ranking', expect.anything());
  expect(page.get('header').text()).toContain('Sezon 01');
  expect(page.get('thead').text()).toContain('Forma');
  expect(page.text()).not.toContain('1650');
  window.dispatchEvent(new KeyboardEvent('keydown', { key: '/', cancelable: true }));
  expect(document.activeElement).toBe(page.get('.search input').element);
  await page.get('.search input').setValue('rez');
  expect(page.findAll('tbody tr')).toHaveLength(1);
  await page.get('.search input').setValue('unknown');
  expect(page.text()).toContain('Brak wyników');
  page.unmount();
});

it('it should open a player profile', async () => {
  const page = await render();
  await page.get('.nick button').trigger('click');
  expect(page.get('dialog h2').text()).toBe('Wiking');
  expect(fetch).toHaveBeenLastCalledWith('/api/ranking/players/' + standing.id, expect.anything());
  page.unmount();
});

it('it should lead from a profile to the chosen match', async () => {
  const matches = [{ number: 7, map: 'Gnoll Wood', won: true, points: 3 }];
  answer = (path) =>
    Response.json(
      path.includes('players') ? { season: 'Sezon 01', player: standing, matches } : ranking,
    );
  const page = await render();
  const push = vi.spyOn(router, 'push').mockResolvedValue(undefined);
  await page.get('.nick button').trigger('click');
  await flushPromises();
  await page.get('dialog tbody a').trigger('click');
  expect(push).toHaveBeenCalledExactlyOnceWith({ name: 'Mecze', query: { mecz: 7 } });
  page.unmount();
});

it('it should show ratings only in the edit form and close it after the session ends', async () => {
  signIn();
  const page = await render();
  expect(fetch).toHaveBeenCalledWith('/api/admin/ranking', expect.anything());
  expect(page.text()).not.toContain('1650');
  expect(page.get('.legend').text()).toContain('Ostatnie 10 gier');
  answer = (path) => Response.json(path.includes('players') ? [player] : ranking);
  await page.get('.edit').trigger('click');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(fetch).toHaveBeenCalledWith(
    '/api/admin/players/' + standing.id,
    expect.objectContaining({ method: 'PUT' }),
  );
  expect(page.find('dialog').exists()).toBe(false);
  await page.get('.edit').trigger('click');
  expect(page.find('dialog').exists()).toBe(true);
  useAuth(pinia).session = null;
  await flushPromises();
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.find('.edit').exists()).toBe(false);
  page.unmount();
});

it('it should describe a missing season and retry a failed request', async () => {
  answer = () => new Response(null, { status: 503 });
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać rankingu.');
  answer = () => Response.json({ ...ranking, season: null, rows: [] });
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.get('[role=status]').text()).toBe('Ranking pojawi się po rozpoczęciu sezonu.');
  page.unmount();
});

it('it should switch to the archive with champions and no recent form', async () => {
  const page = await render();
  await page.setProps({ archive: true });
  await flushPromises();
  expect(page.text()).toContain('Mistrzowie');
  expect(page.get('tbody').text()).toContain('King');
  expect(page.get('tbody').text()).toContain('100,0%');
  expect(page.get('tbody').text()).toContain('MMR');
  expect(page.get('thead').text()).not.toContain('Forma');
  page.unmount();
});

it('it should show an empty archive without players', async () => {
  answer = () => Response.json([]);
  const page = await render({ archive: true });
  expect(page.text()).toContain('Brak zakończonych sezonów.');
  expect(page.find('table').exists()).toBe(false);
  page.unmount();
});

it('it should follow new results without losing the table, the search or the open season', async () => {
  const page = await render();
  await page.get('.search input').setValue('rez');

  answer = () => Response.json({ ...ranking, rows: [{ ...second, place: 1, points: 77 }] });

  receive('changed', 'league');
  await flushPromises();
  expect(page.get('tbody tr').text()).toContain('77');

  answer = () => new Response(null, { status: 503 });

  receive('changed', 'league');
  await flushPromises();
  expect(page.get('tbody tr').text()).toContain('77');
  expect(page.find('[role=alert]').exists()).toBe(false);
  page.unmount();

  const older = { ...archive[0]!, id: '2', name: 'Autumn' };

  answer = () => Response.json([archive[0], older]);

  const history = await render({ archive: true });
  await history.get('select').setValue('2');

  answer = () => Response.json([{ ...older, id: '3', name: 'Spring' }, archive[0], older]);

  receive('changed', 'league');
  await flushPromises();
  expect(history.findAll('option')).toHaveLength(3);
  expect(history.get('select').element.value).toBe('2');
  history.unmount();
});
