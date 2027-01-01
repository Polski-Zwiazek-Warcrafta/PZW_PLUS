import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import { createMemoryHistory } from 'vue-router';
import ProfileDialog from '../../../src/components/shared/ProfileDialog.vue';
import { makeRouter } from '../../../src/router';
import { standing, useDialogs } from '../../support/data';
import { receive } from '../../support/live';

useDialogs();

afterEach(() => {
  vi.unstubAllGlobals();
});

const props = { id: standing.id!, nick: 'Wiking' };
const global = { plugins: [makeRouter(createMemoryHistory())] };
const matches = [
  { number: 9, map: 'Feralas', won: true, points: 3 },
  { number: 8, map: 'Gnoll Wood', won: false, points: -1 },
];

it('it should show the season totals and recent matches', async () => {
  const body = { season: 'Sezon 01', player: standing, matches };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
  const page = mount(ProfileDialog, { props, global });
  expect(page.get('[role=status]').text()).toBe('Ładowanie profilu…');
  await flushPromises();
  expect(fetch).toHaveBeenCalledWith('/api/ranking/players/' + standing.id, expect.anything());

  expect(page.findAll('dd').map((row) => row.text())).toEqual(['1', '12', '3']);

  expect(page.get('.score').text()).toContain('2 wygrane　/　1 porażka');
  expect(page.get('.score').text()).toContain('66,7% wygranych');
  expect(page.get('tbody').text()).toContain('#9FeralasWygrana+3');
  expect(page.get('tbody').text()).toContain('Porażka−1');

  expect(page.findAll('tbody a').map((link) => link.attributes('href'))).toEqual([
    '/mecze?mecz=9',
    '/mecze?mecz=8',
  ]);

  expect(page.get('tbody a').attributes('aria-label')).toBe('Otwórz mecz #9');
  await page.get('header button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should retry a failed request and describe a player without matches', async () => {
  const player = { ...standing, wins: 0, losses: 0 };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(Response.json({ season: 'Sezon 01', player, matches: [] })),
  );
  const page = mount(ProfileDialog, { props, global });
  await flushPromises();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać profilu.');
  await page.get('.p-6 button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak rozegranych meczów.');
  expect(page.find('.bar').exists()).toBe(false);
});

it('it should follow new results while it is open', async () => {
  const body = { season: 'Sezon 01', player: standing, matches };
  const request = vi.fn(async () => Response.json(body));
  vi.stubGlobal('fetch', request);
  const page = mount(ProfileDialog, { props, global });
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(2);

  request.mockImplementation(async () => Response.json({ ...body, matches: matches.slice(1) }));

  receive('changed', 'league');
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(1);
  request.mockRejectedValue(new Error());
  receive('changed', 'league');
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(1);
  page.unmount();
});
