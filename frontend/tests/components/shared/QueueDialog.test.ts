import { mount } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { QueuePlayer } from '@pzw/shared';
import QueueDialog from '../../../src/components/shared/QueueDialog.vue';
import { signup } from '../../support/data';

function player(id: string, nick: string, patch: Partial<QueuePlayer> = {}): QueuePlayer {
  return { id, nick, platform: 'twitch', queued: false, games: 32, winRatio: 49, ...patch };
}

const players = [player('1', 'Pawlik'), player('2', 'Pawel', { queued: true }), player('3', 'Paw')];
const base = { players, busy: false, error: '' };

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

function options(dialog: ReturnType<typeof mount>) {
  return dialog.findAll('[role=option]').map((row) => row.text());
}

it('it should suggest nicknames only and add the chosen player', async () => {
  const dialog = mount(QueueDialog, { props: base });
  const input = dialog.get<HTMLInputElement>('input');
  expect(input.attributes('aria-expanded')).toBe('false');
  await input.setValue('pawl');
  expect(input.attributes('aria-expanded')).toBe('true');
  expect(options(dialog)).toEqual(['Pawlik', '+ Nowy gracz „pawl”']);
  expect(dialog.get('[type=submit]').attributes('disabled')).toBeDefined();
  await dialog.get('[role=option]').trigger('click');
  expect(input.element.value).toBe('Pawlik');
  expect(input.attributes('aria-expanded')).toBe('false');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('add')).toEqual([['1']]);
});

it('it should put an exact match first and forget the choice after typing', async () => {
  const dialog = mount(QueueDialog, { props: base });
  await dialog.get('input').setValue('PAW ');
  expect(options(dialog)).toEqual(['Paw', 'Pawlik', 'Pawel']);
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('add')).toEqual([['3']]);
  await dialog.findAll('[role=option]')[1]!.trigger('click');
  await dialog.get('input').setValue('Pawli');
  expect(dialog.get('[type=submit]').attributes('disabled')).toBeDefined();
});

it('it should support the keyboard and skip queued players', async () => {
  const dialog = mount(QueueDialog, { props: base });
  const input = dialog.get('input');

  const current = () => dialog.get('[aria-selected=true]').text();

  await input.setValue('pa');
  expect(current()).toBe('Pawlik');
  await input.trigger('keydown', { key: 'ArrowDown' });
  expect(current()).toBe('Paw');
  expect(input.attributes('aria-activedescendant')).toBe('player-option-2');
  await input.trigger('keydown', { key: 'ArrowUp' });
  expect(current()).toBe('Pawlik');
  await input.trigger('keydown', { key: 'Escape' });
  expect(input.attributes('aria-expanded')).toBe('false');
  expect(dialog.emitted('close')).toBeUndefined();
  await input.trigger('keydown', { key: 'ArrowDown' });
  await input.trigger('keydown', { key: 'Enter' });
  expect(dialog.emitted('add')).toBeUndefined();
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('add')).toEqual([['1']]);
});

it('it should never add or duplicate a queued player', async () => {
  const dialog = mount(QueueDialog, { props: base });
  await dialog.get('input').setValue('Pawel');
  expect(options(dialog)).toEqual(['Pawel']);
  await dialog.get('[role=option]').trigger('click');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('add')).toBeUndefined();
  expect(dialog.text()).toContain('Pawel jest już na liście.');
});

it('it should offer a new profile for an unknown nickname', async () => {
  const dialog = mount(QueueDialog, { props: { ...base, players: [] } });
  expect(dialog.text()).toContain('Nie ma jeszcze graczy');
  await dialog.get('input').setValue(' Senna ');
  expect(options(dialog)).toEqual(['+ Nowy gracz „Senna”']);
  await dialog.get('[role=option]').trigger('click');
  expect(dialog.emitted('create')).toEqual([['Senna']]);
});

it('it should link a chat account also to a player who is already queued', async () => {
  const dialog = mount(QueueDialog, { props: { ...base, signup } });
  expect(dialog.get('h2').text()).toBe('Połącz z graczem');
  expect(dialog.get('.account').text()).toContain('Twitch　/　Kobold91');
  await dialog.get('input').setValue('nobody');
  expect(options(dialog)).toEqual([]);
  expect(dialog.text()).toContain('Nie ma takiego gracza.');
  await dialog.get('input').setValue('pawe');
  await dialog.get('[role=option]').trigger('click');
  expect(dialog.get('[type=submit]').text()).toBe('Połącz z graczem');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('add')).toEqual([['2']]);
  await dialog.findAll('.actions button')[0]!.trigger('click');
  expect(dialog.emitted('close')).toHaveLength(1);
});

it('it should handle loading, failed, busy and error states', async () => {
  const dialog = mount(QueueDialog, { props: { ...base, players: null } });
  await dialog.get('input').setValue('Senna');
  expect(dialog.text()).toContain('Ładowanie graczy');
  expect(dialog.get('[type=submit]').attributes('disabled')).toBeDefined();
  await dialog.setProps({ failed: true });
  await dialog.get('.hint button').trigger('click');
  expect(dialog.emitted('retry')).toHaveLength(1);
  await dialog.setProps({ failed: false, players, busy: true, error: 'Błąd' });
  await dialog.get('header button').trigger('click');
  expect(dialog.emitted('close')).toBeUndefined();
  expect(dialog.get('[role=alert]').text()).toBe('Błąd');
});
