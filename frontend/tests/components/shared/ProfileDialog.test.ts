import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, expect, it, vi } from 'vitest';
import ProfileDialog from '../../../src/components/shared/ProfileDialog.vue';
import { standing, useDialogs } from '../../support/data';

useDialogs();

afterEach(() => {
  vi.unstubAllGlobals();
});

const props = { id: standing.id!, nick: 'Wiking' };
const matches = [
  { number: 9, map: 'Feralas', won: true, points: 3 },
  { number: 8, map: 'Gnoll Wood', won: false, points: -1 },
];

it('it should show the season totals and recent matches', async () => {
  const body = { season: 'Sezon 01', player: standing, matches };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json(body)));
  const page = mount(ProfileDialog, { props });
  expect(page.get('[role=status]').text()).toBe('Ładowanie profilu…');
  await flushPromises();
  expect(fetch).toHaveBeenCalledWith('/api/ranking/players/' + standing.id, expect.anything());

  expect(page.findAll('dd').map((row) => row.text())).toEqual(['1', '12', '3']);

  expect(page.get('.score').text()).toContain('2 wygrane　/　1 porażka');
  expect(page.get('.score').text()).toContain('66,7% wygranych');
  expect(page.get('tbody').text()).toContain('#9FeralasWygrana+3');
  expect(page.get('tbody').text()).toContain('Porażka−1');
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
  const page = mount(ProfileDialog, { props });
  await flushPromises();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać profilu.');
  await page.get('.p-6 button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak rozegranych meczów.');
  expect(page.find('.bar').exists()).toBe(false);
});
