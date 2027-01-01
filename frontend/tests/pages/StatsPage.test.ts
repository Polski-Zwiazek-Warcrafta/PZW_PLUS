import { flushPromises, mount } from '@vue/test-utils';
import { createPinia, type Pinia } from 'pinia';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import StatsPage from '../../src/pages/StatsPage.vue';
import { receive } from '../support/live';
import { useAuth } from '../../src/stores/auth';
import { stats } from '../support/data';

let pinia: Pinia;
let answer: (path: string) => Response | Promise<Response>;

beforeEach(() => {
  pinia = createPinia();
  answer = () => Response.json(stats);

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => answer(path)),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function render() {
  const page = mount(StatsPage, { global: { plugins: [pinia] } });
  await flushPromises();
  return page;
}

it('it should show races, maps and ranks of the current season', async () => {
  const page = await render();
  expect(fetch).toHaveBeenCalledExactlyOnceWith('/api/stats?scope=season', expect.anything());
  expect(page.get('header').text()).toContain('Warcraft III');
  expect(page.get('header p').text()).toBe('Sezon 01　/　3 zawodników　/　4 mecze');

  expect(page.findAll('h2').map((node) => node.text())).toEqual([
    'Wszyscy gracze',
    'TOP 15',
    'Rozegrane mapy',
    'Liczba graczy według rangi',
  ]);

  expect(page.findAll('.maps li').map((row) => row.text())).toEqual(['Gnoll Wood3', 'Feralas1']);

  expect(page.findAll('.maps i')[0]!.attributes('style')).toContain('width: 100%');

  expect(page.findAll('.ranks li').map((row) => row.text())).toEqual(['1BM', '2PE']);

  expect(page.findAll('.ranks i').map((bar) => bar.classes('most'))).toEqual([false, true]);

  page.unmount();
});

it('it should name the streamer panel after signing in', async () => {
  useAuth(pinia).session = { role: 'superadmin', token: 't', expiresAt: Date.now() + 60000 };
  const page = await render();
  expect(page.get('header small').text()).toContain('Panel streamera');
  page.unmount();
});

it('it should switch to all seasons and ignore a late answer for the previous choice', async () => {
  let finish!: (response: Response) => void;
  answer = (path) =>
    path.endsWith('season')
      ? new Promise((resolve) => (finish = resolve))
      : Response.json({ ...stats, players: 35, matches: 214 });
  const page = await render();
  expect(page.get('[role=status]').text()).toBe('Ładowanie statystyk…');
  await page.get('select').setValue('all');
  await flushPromises();
  finish(Response.json(stats));
  await flushPromises();
  expect(page.get('header p').text()).toBe('Wszystkie sezony　/　35 zawodników　/　214 meczów');
  page.unmount();
});

it('it should describe a missing season and still offer all seasons', async () => {
  answer = () => Response.json({ ...stats, season: null });
  const page = await render();
  expect(page.get('[role=status]').text()).toBe('Statystyki pojawią się po rozpoczęciu sezonu.');
  await page.get('select').setValue('all');
  await flushPromises();
  expect(page.find('.ranks').exists()).toBe(true);
  page.unmount();
});

it('it should show a season without matches', async () => {
  answer = () =>
    Response.json({
      ...stats,
      players: 0,
      matches: 0,
      maps: [],
      ranks: stats.ranks.map((rank) => ({ ...rank, players: 0 })),
    });

  const page = await render();
  expect(page.text()).toContain('Brak rozegranych meczów.');
  expect(page.get('.ranks i').attributes('style')).toContain('height: 0px');
  expect(page.find('.most').exists()).toBe(false);
  page.unmount();
});

it('it should retry a failed request', async () => {
  answer = () => new Response(null, { status: 503 });
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać statystyk.');
  answer = () => Response.json(stats);
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.find('[role=alert]').exists()).toBe(false);
  expect(page.find('.maps').exists()).toBe(true);
  page.unmount();
});

it('it should follow new results and keep the last ones during an outage', async () => {
  const page = await render();

  answer = () => Response.json({ ...stats, matches: 5 });

  receive('changed', 'league');
  await flushPromises();
  expect(page.get('header p').text()).toContain('5 meczów');

  answer = () => new Response(null, { status: 503 });

  receive('changed', 'league');
  await flushPromises();
  expect(page.get('header p').text()).toContain('5 meczów');
  expect(page.find('[role=alert]').exists()).toBe(false);
  page.unmount();
});
