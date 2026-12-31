import { mount } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { AdminSignup } from '@pzw/shared';
import PlayerDialog from '../../../src/components/shared/PlayerDialog.vue';

const signup: AdminSignup = {
  id: 'a'.repeat(24),
  nick: 'Kobold91',
  platform: 'twitch',
  isNew: true,
  lobby: null,
  games: 0,
  winRatio: null,
  link: 'https://www.twitch.tv/kobold91',
  player: null,
};
const base = { busy: false, error: '' };

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
});

it('it should show the chat account and create a profile from it', async () => {
  const dialog = mount(PlayerDialog, { props: { ...base, signup } });
  expect(dialog.get('h2').text()).toBe('Dodaj gracza');
  expect(dialog.get('.account a').text()).toBe('twitch.tv/kobold91');
  expect(dialog.get('.account a').attributes('rel')).toContain('noopener');
  expect(dialog.get<HTMLInputElement>('[name=nick]').element.value).toBe('Kobold91');
  expect(dialog.get<HTMLSelectElement>('select').element.value).toBe('');
  await dialog.get('select').setValue('Nocne elfy');
  await dialog.get('[name=mmr]').setValue(1000);
  await dialog.get('[name=deviation]').setValue(80);
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([
    [{ nick: 'Kobold91', race: 'Nocne elfy', mmr: 1000, deviation: 80 }],
  ]);
});

it('it should explain the first invalid field', async () => {
  const dialog = mount(PlayerDialog, { props: { ...base, nick: ' ' } });

  const expectWarning = async (copy: string) => {
    await dialog.get('form').trigger('submit');
    expect(dialog.get('[role=alert]').text()).toBe(copy);
  };

  await expectWarning('Podaj nick do 60 znaków.');
  await dialog.get('[name=nick]').setValue('Test');
  await expectWarning('Wybierz rasę.');
  await dialog.get('select').setValue('Orki');
  await dialog.get('[name=mmr]').setValue('');
  await expectWarning('Podaj MMR od 0 do 10000.');
  await dialog.get('[name=mmr]').setValue(0);
  await dialog.get('[name=deviation]').setValue(79);
  await expectWarning('Podaj dewiację od 80 do 1000.');
  expect(dialog.emitted('save')).toBeUndefined();
  expect(dialog.find('.account').exists()).toBe(false);
});

it('it should edit an existing profile and show server errors', async () => {
  const player = { nick: 'Kobold', race: 'Orki' as const, mmr: 1500.5, deviation: 90 };
  const dialog = mount(PlayerDialog, {
    props: { busy: false, error: 'Błąd', signup: { ...signup, link: null, player } },
  });
  expect(dialog.get('h2').text()).toBe('Edytuj gracza');
  expect(dialog.get('.account').text()).toBe('Twitch　/　Kobold91');
  expect(dialog.get('[role=alert]').text()).toBe('Błąd');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([[player]]);
});

it('it should block closing and saving while busy', async () => {
  const dialog = mount(PlayerDialog, { props: { ...base, signup, busy: true } });
  await dialog.get('header button').trigger('click');
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('close')).toBeUndefined();
  expect(dialog.find('[role=alert]').exists()).toBe(false);
  expect(dialog.get('[type=submit]').attributes('aria-busy')).toBe('true');
});

it('it should edit a profile from the list with its history and accounts', async () => {
  const profile = { id: '1', nick: 'Wiking', race: 'Orki' as const, mmr: 1500, deviation: 90 };
  const dialog = mount(PlayerDialog, { props: { ...base, profile } });
  const [history, accounts] = dialog.findAll('.links button');
  await history!.trigger('click');
  await accounts!.trigger('click');
  expect(dialog.emitted('history')).toHaveLength(1);
  expect(dialog.emitted('accounts')).toHaveLength(1);
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([
    [{ nick: 'Wiking', race: 'Orki', mmr: 1500, deviation: 90 }],
  ]);
});

it('it should use a custom label for a new player', () => {
  const dialog = mount(PlayerDialog, { props: { ...base, action: 'Dodaj gracza' } });
  expect(dialog.get('[type=submit]').text()).toBe('Dodaj gracza');
  expect(dialog.find('.links').exists()).toBe(false);
});

it('it should show rounded ratings and save the exact value of an untouched field', async () => {
  const profile = {
    id: '1',
    nick: 'Wiking',
    race: 'Orki' as const,
    mmr: 1337.6629,
    deviation: 143.3272,
  };
  const dialog = mount(PlayerDialog, { props: { ...base, profile } });
  expect(dialog.get<HTMLInputElement>('[name=mmr]').element.value).toBe('1338');
  expect(dialog.get<HTMLInputElement>('[name=deviation]').element.value).toBe('143');
  await dialog.get('[name=deviation]').setValue(150);
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([
    [{ nick: 'Wiking', race: 'Orki', mmr: 1337.6629, deviation: 150 }],
  ]);
});

it('it should suggest starting ratings for a new player and let the streamer change them', async () => {
  const dialog = mount(PlayerDialog, { props: { ...base, nick: 'Nowy' } });
  expect(dialog.get<HTMLInputElement>('[name=mmr]').element.value).toBe('1000');
  expect(dialog.get<HTMLInputElement>('[name=deviation]').element.value).toBe('180');
  await dialog.get('select').setValue('Orki');
  await dialog.get('form').trigger('submit');
  await dialog.get('[name=mmr]').setValue(1500);
  await dialog.get('form').trigger('submit');
  expect(dialog.emitted('save')).toEqual([
    [{ nick: 'Nowy', race: 'Orki', mmr: 1000, deviation: 180 }],
    [{ nick: 'Nowy', race: 'Orki', mmr: 1500, deviation: 180 }],
  ]);
});

it('it should offer linking only for a signup without a profile', async () => {
  const dialog = mount(PlayerDialog, { props: { ...base, signup } });
  await dialog.get('.links button').trigger('click');
  expect(dialog.get('.links').text()).toBe('Połącz z istniejącym graczem');
  expect(dialog.emitted('link')).toHaveLength(1);
  const player = { nick: 'Kobold', race: 'Orki' as const, mmr: 1500, deviation: 90 };
  await dialog.setProps({ busy: true });
  expect(dialog.get('.links button').attributes('disabled')).toBeDefined();
  const known = mount(PlayerDialog, { props: { ...base, signup: { ...signup, player } } });
  expect(known.find('.links').exists()).toBe(false);
});
