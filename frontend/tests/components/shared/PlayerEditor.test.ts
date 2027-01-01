import { flushPromises, mount } from '@vue/test-utils';
import { beforeEach, expect, it, vi } from 'vitest';
import PlayerEditor from '../../../src/components/shared/PlayerEditor.vue';
import { player, useDialogs } from '../../support/data';

const auth = vi.hoisted(() => ({
  savePlayer: vi.fn(),
  playerChanges: vi.fn(async () => []),
  players: vi.fn(async () => [player]),
  unlinkAccount: vi.fn(async () => [{ ...player, accounts: [] }]),
}));

vi.mock('../../../src/stores/auth', () => ({ useAuth: () => auth }));

useDialogs();

beforeEach(() => {
  auth.savePlayer.mockReset().mockResolvedValue([player]);
});

it('it should save an edited profile once and return the new list', async () => {
  const page = mount(PlayerEditor, { props: { profile: player } });
  await page.get('[name=mmr]').setValue(1700);
  void page.get('form').trigger('submit');
  void page.get('form').trigger('submit');
  await flushPromises();
  const input = { nick: 'Wiking', race: 'Orki', mmr: 1700, deviation: 100 };
  expect(auth.savePlayer).toHaveBeenCalledExactlyOnceWith(input, player.id);
  expect(page.emitted('saved')).toEqual([[[player]]]);
});

it('it should add a new player without history or accounts', async () => {
  const page = mount(PlayerEditor);
  expect(page.get('[type=submit]').text()).toBe('Dodaj gracza');
  expect(page.find('.links').exists()).toBe(false);
  await page.get('header button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});

it.each([
  ['listening', 'Najpierw zakończ zapisy'],
  ['Unavailable', 'Nie udało się zapisać gracza'],
])('it should explain the failure %s', async (reason, copy) => {
  auth.savePlayer.mockRejectedValue(new Error(reason));
  const page = mount(PlayerEditor, { props: { profile: player } });
  await page.get('form').trigger('submit');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain(copy);
  expect(page.emitted('saved')).toBeUndefined();
});

it('it should open the history and accounts above the form', async () => {
  const page = mount(PlayerEditor, { props: { profile: player } });
  const [history, accounts] = page.findAll('.links button');
  await history!.trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Historia zmian gracza');
  await page.findAll('dialog')[1]!.get('header button').trigger('click');
  await accounts!.trigger('click');
  await flushPromises();
  expect(page.findAll('dialog')[1]!.get('h2').text()).toBe('Powiązane konta');
  expect(page.emitted('close')).toBeUndefined();
});

it('it should pass on the list after detaching an account and stay open', async () => {
  const page = mount(PlayerEditor, { props: { profile: player } });
  await page.findAll('.links button')[1]!.trigger('click');
  await flushPromises();
  await page.get('li button').trigger('click');
  await page.findAll('dialog')[2]!.findAll('.actions button')[1]!.trigger('click');
  await flushPromises();
  expect(page.emitted('changed')).toEqual([[[{ ...player, accounts: [] }]]]);
  expect(page.emitted('close')).toBeUndefined();
  expect(page.text()).toContain('Brak kont.');
});
