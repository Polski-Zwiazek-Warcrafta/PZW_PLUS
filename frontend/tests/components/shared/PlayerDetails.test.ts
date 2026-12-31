import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import PlayerDetails from '../../../src/components/shared/PlayerDetails.vue';
import { id, player, useDialogs } from '../../support/data';

const auth = vi.hoisted(() => ({ playerChanges: vi.fn(), players: vi.fn() }));

vi.mock('../../../src/stores/auth', () => ({ useAuth: () => auth }));

useDialogs();

const props = { id: player.id, nick: 'Wiking' };
const before = { race: 'Orki', mmr: 1500, deviation: 100 };

beforeEach(() => {
  auth.playerChanges.mockReset().mockResolvedValue([]);
  auth.players.mockReset().mockResolvedValue([player]);
});

it('it should list every changed field separately', async () => {
  const after = { race: 'Ludzie', mmr: 1600, deviation: 100 };
  const date = '2026-12-31T12:00:00.000Z';
  auth.playerChanges.mockResolvedValue([{ id: id('a'), date, before, after }]);
  const page = mount(PlayerDetails, { props: { ...props, view: 'history' } });
  expect(page.get('[role=status]').text()).toBe('Ładowanie…');
  await flushPromises();
  const rows = page.findAll('tbody tr').map((row) => row.text());
  expect(rows).toHaveLength(2);
  expect(rows[0]).toContain('MMR1500 → 1600');
  expect(rows[1]).toContain('RasaOrki → Ludzie');
  await page.findAll('button').at(-1)!.trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should show linked accounts or explain how they appear', async () => {
  const page = mount(PlayerDetails, { props: { ...props, view: 'accounts' } });
  await flushPromises();
  expect(page.get('a').attributes('href')).toBe('https://www.twitch.tv/wiking');
  expect(page.get('a').attributes('rel')).toContain('noopener');
  auth.players.mockResolvedValue([]);
  const empty = mount(PlayerDetails, { props: { ...props, view: 'accounts' } });
  await flushPromises();
  expect(empty.text()).toContain('Brak kont.');
});

it('it should retry after a failure and describe an empty history', async () => {
  auth.playerChanges.mockRejectedValueOnce(new Error());
  const page = mount(PlayerDetails, { props: { ...props, view: 'history' } });
  await flushPromises();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać danych.');
  await page.get('.p-6 button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak ręcznych zmian.');
});
