import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import type { Side, SquadEditor as Editor } from '@pzw/shared';
import SquadEditor from '../../../src/components/shared/SquadEditor.vue';
import { candidate, card, editor, id } from '../../support/data';

const full: Editor = {
  ...editor,
  map: card.map,
  teamA: card.teamA,
  teamB: card.teamB,
  balance: { level: 'even', side: null },
  candidates: [
    candidate('Ala', { selected: true }),
    candidate('Gal', { playerId: id('1') }),
    candidate('Nowy', { playerId: null, race: null, mmr: null, signupId: id('2') }),
    candidate('Zajety', { playerId: id('3'), takenBy: 4 }),
  ],
};

it('it should start with six empty seats and no way to approve', () => {
  const page = mount(SquadEditor, { props: { editor } });
  expect(page.get('h1').text()).toBe('Wybór graczy');
  expect(page.get('.head small').text()).toBe('Lobby');
  expect(page.get('.status').text()).toContain('Brakuje graczy: 6');
  expect(page.get('.status').text()).toContain('0/6');
  expect(page.findAll('.seat')).toHaveLength(6);
  expect(page.get('.save').attributes('disabled')).toBeDefined();
  expect(page.get('.queue header').text()).toContain('1 wolna osoba');
  expect(page.get('.queue tbody').text()).toContain('560%1500');
});

it('it should select and release a player once per click', async () => {
  const page = mount(SquadEditor, { props: { editor } });
  await page.get('.check').trigger('click');
  await page.get('.queue tbody tr').trigger('click');
  await page.setProps({
    editor: { ...editor, candidates: [candidate('Ala', { selected: true })] },
  });
  expect(page.get('.check').attributes('aria-checked')).toBe('true');
  await page.get('.check').trigger('click');
  expect(page.emitted('select')).toEqual([
    [id('d'), true],
    [id('d'), true],
    [id('d'), false],
  ]);
});

it('it should lock other players once the squad is full', async () => {
  const page = mount(SquadEditor, { props: { editor: full } });
  const boxes = page.findAll('.check');

  expect(boxes.map((box) => box.attributes('disabled') === undefined)).toEqual([true, false]);

  await page.findAll('.queue tbody tr')[1]!.trigger('click');
  expect(page.emitted('select')).toBeUndefined();
  expect(page.get('.taken').text()).toContain('Zajęty w Lobby 04');
});

it('it should ask for a profile before a new person can be selected', async () => {
  const page = mount(SquadEditor, { props: { editor: full } });
  await page.get('[aria-label="Dodaj gracza Nowy"]').trigger('click');
  await page.findAll('.queue tbody tr')[2]!.trigger('click');
  expect(page.emitted('create')).toEqual([[id('2')]]);
  expect(page.emitted('select')).toBeUndefined();
});

it.each([
  ['even', null, 'Można grać', 'Utwórz lobby', false],
  ['light', 'A', 'Lekka przewaga A', 'Utwórz lobby', false],
  ['heavy', 'B', 'Duża przewaga B', 'Graj mimo przewagi', true],
] as const)(
  'it should approve a squad with the %s balance',
  async (level, side, title, action, accept) => {
    const balance = { level, side: side as Side | null };
    const page = mount(SquadEditor, { props: { editor: { ...full, balance } } });
    expect(page.get('.status strong').text()).toBe(title);
    expect(page.get('.save').text()).toBe(action);
    await page.get('.save').trigger('click');
    expect(page.emitted('approve')).toEqual([[accept]]);
  },
);

it('it should edit an existing lobby with the option to remove it', async () => {
  const page = mount(SquadEditor, { props: { editor: { ...full, isNew: false, number: 4 } } });
  expect(page.get('h1').text()).toBe('Edycja Lobby 04');
  expect(page.get('.save').text()).toBe('Zapisz wybór');
  await page.get('.drop').trigger('click');
  await page.get('.cancel').trigger('click');
  expect(page.get('.cancel').text()).toBe('Anuluj zmiany');
  expect(page.emitted('remove')).toHaveLength(1);
  expect(page.emitted('cancel')).toHaveLength(1);
});

it('it should show errors, an empty list and a busy state', () => {
  const page = mount(SquadEditor, {
    props: { editor: { ...full, candidates: [] }, busy: true, error: 'Błąd' },
  });
  expect(page.get('[role=alert]').text()).toBe('Błąd');
  expect(page.get('.none').text()).toContain('Brak wolnych graczy');
  expect(page.findAll('button:not([disabled])')).toHaveLength(0);
});
