import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import PlayerDetails from '../../../src/components/shared/PlayerDetails.vue';
import { id, player, useDialogs } from '../../support/data';

const auth = vi.hoisted(() => ({
  playerChanges: vi.fn(),
  players: vi.fn(),
  unlinkAccount: vi.fn(),
}));

vi.mock('../../../src/stores/auth', () => ({ useAuth: () => auth }));

useDialogs();

const props = { id: player.id, nick: 'Wiking' };
const before = { race: 'Orki', mmr: 1500, deviation: 100 };

beforeEach(() => {
  auth.playerChanges.mockReset().mockResolvedValue([]);
  auth.players.mockReset().mockResolvedValue([player]);
  auth.unlinkAccount.mockReset().mockResolvedValue([{ ...player, accounts: [] }]);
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

async function renderAccounts() {
  const page = mount(PlayerDetails, { props: { ...props, view: 'accounts' } });
  await flushPromises();
  return page;
}

it('it should detach the chosen account only after a confirmation', async () => {
  const second = { ...player.accounts[0]!, id: id('8'), handle: 'wiking2' };
  const list = [{ ...player, accounts: [...player.accounts, second] }];
  auth.players.mockResolvedValue(list);
  auth.unlinkAccount.mockResolvedValue([player]);
  const page = await renderAccounts();
  const button = page.findAll('li button')[1]!;
  expect(button.attributes('aria-label')).toBe('Odepnij konto Twitch wiking2');
  await button.trigger('click');
  const dialog = page.findAll('dialog')[1]!;
  expect(dialog.text()).toContain('Twitch　/　wiking2');
  await dialog.findAll('.actions button')[0]!.trigger('click');
  expect(page.findAll('dialog')).toHaveLength(1);
  expect(auth.unlinkAccount).not.toHaveBeenCalled();

  await button.trigger('click');
  const confirm = page.findAll('dialog')[1]!.findAll('.actions button')[1]!;
  void confirm.trigger('click');
  void confirm.trigger('click');
  await flushPromises();
  expect(auth.unlinkAccount).toHaveBeenCalledExactlyOnceWith(player.id, second.id);
  expect(page.emitted('changed')).toEqual([[[player]]]);
  expect(page.findAll('dialog')).toHaveLength(1);

  expect(page.findAll('li a').map((link) => link.text())).toEqual(['wiking']);
});

it.each([
  ['listening', 'Najpierw zakończ zapisy'],
  ['taken', 'To konto gra teraz w lobby.'],
  ['missing_account', 'To konto jest już odpięte.'],
  ['Unavailable', 'Nie udało się odpiąć konta.'],
])('it should explain why an account stays after %s', async (reason, copy) => {
  auth.unlinkAccount.mockRejectedValue(new Error(reason));
  const page = await renderAccounts();
  await page.get('li button').trigger('click');
  await page.findAll('dialog')[1]!.findAll('.actions button')[1]!.trigger('click');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain(copy);
  expect(page.findAll('li')).toHaveLength(1);
  expect(page.emitted('changed')).toBeUndefined();
});
