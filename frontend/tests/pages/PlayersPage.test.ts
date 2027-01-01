import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import PlayersPage from '../../src/pages/PlayersPage.vue';
import { receive } from '../support/live';
import { id, player, useDialogs } from '../support/data';

const auth = vi.hoisted(() => ({
  players: vi.fn(),
  savePlayer: vi.fn(),
  removePlayer: vi.fn(),
  unlinkAccount: vi.fn(),
}));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

vi.mock('../../src/api/client', () => ({ seasonName: async () => 'Sezon 01' }));

useDialogs();

const other = { ...player, id: id('1'), nick: 'Rezun', accounts: [] };

beforeEach(() => {
  auth.players.mockReset().mockResolvedValue([player, other]);
  auth.savePlayer.mockReset().mockResolvedValue([player]);
});

async function render() {
  const page = mount(PlayersPage);
  await flushPromises();
  return page;
}

it('it should list profiles and find them by nickname or account', async () => {
  const page = await render();
  expect(page.get('.page-head').text()).toContain('2 zawodników　/　Profile i konta');
  expect(page.get('tbody tr').text()).toMatch(/^WikingOrki1500100Twitch Edytuj\s*Usuń$/);
  expect(page.findAll('tbody tr')[1]!.text()).toContain('—');
  await page.get('input').setValue('rez');
  expect(page.findAll('tbody tr')).toHaveLength(1);
  await page.get('input').setValue('nobody');
  expect(page.get('tbody').text()).toBe('Brak wyników');
});

it('it should edit a profile and adopt the returned list', async () => {
  const page = await render();
  await page.get('.edit').trigger('click');
  expect(page.get('dialog h2').text()).toBe('Edytuj gracza');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(auth.savePlayer).toHaveBeenCalledWith(expect.anything(), player.id);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.findAll('tbody tr')).toHaveLength(1);
  expect(page.get('[role=status]').text()).toContain('Zmiany zapisane');
  page.unmount();
});

it('it should add a player by hand', async () => {
  const page = await render();
  await page.get('.add').trigger('click');
  await page.get('dialog [name=nick]').setValue('Nowy');
  await page.get('dialog select').setValue('Orki');
  await page.get('dialog [name=mmr]').setValue(1000);
  await page.get('dialog [name=deviation]').setValue(200);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  const input = { nick: 'Nowy', race: 'Orki', mmr: 1000, deviation: 200 };
  expect(auth.savePlayer).toHaveBeenCalledWith(input, undefined);
  expect(page.get('[role=status]').text()).toContain('Gracz dodany');
  page.unmount();
});

it('it should retry a failed request and describe an empty list', async () => {
  auth.players.mockRejectedValueOnce(new Error()).mockResolvedValueOnce([]);
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać zawodników.');
  expect(page.get('.add').attributes('disabled')).toBeDefined();
  await page.get('section button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Lista jest pusta');
});

it('it should count accounts on one platform and refresh them after detaching', async () => {
  const [account] = player.accounts;
  const second = { ...account!, id: id('8'), handle: 'wiking2' };
  const tube = { ...account!, id: id('7'), platform: 'youtube' as const, handle: 'tube' };
  auth.players.mockResolvedValue([{ ...player, accounts: [account, second, tube] }]);
  auth.unlinkAccount.mockResolvedValue([{ ...player, accounts: [account, tube] }]);
  const page = await render();
  expect(page.get('td.account').text()).toBe('Twitch ×2, YouTube');
  await page.get('.edit').trigger('click');
  await page.findAll('.links button')[1]!.trigger('click');
  await flushPromises();
  await page.findAll('li button')[1]!.trigger('click');
  await page.findAll('dialog')[2]!.findAll('.actions button')[1]!.trigger('click');
  await flushPromises();
  expect(page.get('td.account').text()).toBe('Twitch, YouTube');
  page.unmount();
});

it('it should show changes made elsewhere at once', async () => {
  const page = await render();
  auth.players.mockResolvedValue([{ ...player, nick: 'Nowy nick' }]);
  receive('changed', 'league');
  await flushPromises();
  expect(page.get('tbody').text()).toContain('Nowy nick');
  page.unmount();
});

it('it should sort every column in both directions and keep the order while searching', async () => {
  const last = { ...other, id: id('2'), nick: 'Żubr', race: 'Ludzie' as const };
  auth.players.mockResolvedValue([
    { ...player, mmr: 1500, deviation: 100 },
    { ...last, mmr: 900, deviation: 180 },
    { ...other, mmr: 1000.5, deviation: 80 },
  ]);
  const page = await render();

  const nicks = () => page.findAll('tbody tr td:first-child').map((cell) => cell.text());

  const click = (i: number) => page.findAll('th button')[i]!.trigger('click');

  expect(page.findAll('th button')).toHaveLength(5);
  expect(nicks()).toEqual(['Wiking', 'Żubr', 'Rezun']);
  await click(0);
  expect(nicks()).toEqual(['Rezun', 'Wiking', 'Żubr']);
  await click(0);
  expect(nicks()).toEqual(['Żubr', 'Wiking', 'Rezun']);
  await click(2);
  expect(nicks()).toEqual(['Wiking', 'Rezun', 'Żubr']);
  await click(2);
  expect(nicks()).toEqual(['Żubr', 'Rezun', 'Wiking']);
  await click(3);
  expect(nicks()).toEqual(['Żubr', 'Wiking', 'Rezun']);
  await click(1);
  expect(nicks()).toEqual(['Żubr', 'Rezun', 'Wiking']);
  await click(4);
  // Equal values are ordered by nickname.
  expect(nicks()).toEqual(['Rezun', 'Żubr', 'Wiking']);
  await page.get('input').setValue('r');
  expect(nicks()).toEqual(['Rezun', 'Żubr']);
});

it('it should remove a player only after a confirmation', async () => {
  auth.removePlayer.mockReset().mockResolvedValue([other]);
  const page = await render();
  await page.get('.remove').trigger('click');
  expect(page.get('dialog').text()).toContain('Wiking');
  expect(page.get('dialog').text()).toContain('poprzednich sezonów');
  expect(auth.removePlayer).not.toHaveBeenCalled();
  void page.findAll('dialog .actions button')[1]!.trigger('click');
  void page.findAll('dialog .actions button')[1]!.trigger('click');
  await flushPromises();
  expect(auth.removePlayer).toHaveBeenCalledExactlyOnceWith(player.id);
  expect(page.find('dialog').exists()).toBe(false);
  expect(page.findAll('tbody tr')).toHaveLength(1);
  expect(page.get('[role=status]').text()).toContain('Gracz usunięty');
  page.unmount();
});

it.each([
  ['has_matches', 'Najpierw usuń je w zakładce Mecze'],
  ['taken', 'jest teraz w lobby'],
  ['in_finals', 'w drużynie finałowej'],
  ['listening', 'Najpierw zakończ zapisy'],
  ['Unavailable', 'Nie udało się usunąć gracza'],
])('it should explain why a player was not removed: %s', async (reason, copy) => {
  auth.removePlayer.mockReset().mockRejectedValue(new Error(reason));
  const page = await render();
  await page.get('.remove').trigger('click');
  await page.findAll('dialog .actions button')[1]!.trigger('click');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain(copy);
  expect(page.findAll('tbody tr')).toHaveLength(2);
  await page.findAll('dialog .actions button')[0]!.trigger('click');
  expect(page.find('dialog').exists()).toBe(false);
  page.unmount();
});
