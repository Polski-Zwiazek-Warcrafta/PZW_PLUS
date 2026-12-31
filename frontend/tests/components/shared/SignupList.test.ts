import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import type { AdminSignup } from '@pzw/shared';
import SignupList from '../../../src/components/shared/SignupList.vue';

const fresh: AdminSignup = {
  id: 'a'.repeat(24),
  nick: 'Kobold91',
  platform: 'twitch',
  isNew: true,
  lobby: null,
  games: 0,
  winRatio: null,
  link: null,
  player: null,
};
const known = { ...fresh, id: 'b'.repeat(24), nick: 'Pawlik', isNew: false };

it('it should show an empty list with a manual signup only to the streamer', async () => {
  const list = mount(SignupList, { props: { signups: [] } });
  expect(list.text()).toContain('Lista zgłoszeń jest pusta');
  expect(list.find('button').exists()).toBe(false);
  await list.setProps({ editable: true });
  await list.get('button').trigger('click');
  expect(list.emitted('add')).toHaveLength(1);
});

it('it should describe new, active and returning players', () => {
  const signups = [fresh, { ...known, games: 22, winRatio: 60 }, { ...known, id: 'c'.repeat(24) }];
  const list = mount(SignupList, { props: { signups } });
  expect(list.get('header').text()).toContain('3 osoby');
  const rows = list.findAll('li').map((row) => row.text());
  expect(rows[0]).toContain('Nowy');
  expect(rows[0]).not.toContain('Wolny');
  expect(rows[1]).toContain('22 gry60%Wolny');
  expect(rows[2]).toContain('0 gier—');
  expect(list.find('button').exists()).toBe(false);
});

it('it should emit the selected signup for every action', async () => {
  const list = mount(SignupList, { props: { signups: [fresh, known], editable: true } });
  await list.get('.add').trigger('click');
  await list.get('[aria-label="Dodaj gracza Kobold91"]').trigger('click');
  await list.get('[aria-label="Edytuj gracza Pawlik"]').trigger('click');
  await list.get('[aria-label="Usuń zgłoszenie Pawlik"]').trigger('click');
  expect(list.emitted('add')).toHaveLength(1);
  expect(list.emitted('edit')).toEqual([[fresh], [known]]);
  expect(list.emitted('remove')).toEqual([[known]]);
});

it('it should disable every action while busy', () => {
  const list = mount(SignupList, {
    props: { signups: [fresh, known], editable: true, busy: true },
  });
  expect(list.findAll('button:not([disabled])')).toHaveLength(0);
});

it('it should show the lobby of a busy player instead of actions', async () => {
  const list = mount(SignupList, {
    props: { signups: [{ ...known, lobby: 2 }], editable: true },
  });
  expect(list.get('li').text()).toContain('Lobby 2');
  expect(list.get('li').find('button').exists()).toBe(false);
  await list.setProps({ editable: false });
  expect(list.get('li').text()).toContain('Lobby 2');
  expect(list.get('li').text()).not.toContain('Wolny');
});

it('it should not mark players added by hand', () => {
  const list = mount(SignupList, { props: { signups: [{ ...known, platform: 'manual' }] } });
  expect(list.get('li').text()).toContain(known.nick);
  expect(list.get('li').text()).not.toContain('Ręcznie');
});
