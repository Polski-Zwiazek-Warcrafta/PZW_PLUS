import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import ResultDialog from '../../../src/components/shared/ResultDialog.vue';
import { useDialogs } from '../../support/data';

useDialogs();

const props = { winner: 'A' as const, place: 'Lobby 01', players: ['Ala', 'Bob', 'Cez'] };

it('it should name the winners and their points before saving', async () => {
  const page = mount(ResultDialog, { props: { ...props, points: { win: 3, loss: -1 } } });
  expect(page.get('h2').text()).toBe('Potwierdź wygraną A');
  expect(page.get('h3').text()).toBe('Drużyna A　/　Ala　/　Bob　/　Cez');
  expect(page.get('.points').text()).toBe('Wygrani +3 pkt　/　Przegrani −1 pkt');
  await page.get('.actions .primary').trigger('click');
  await page.get('.actions button').trigger('click');
  expect(page.emitted('confirm')).toHaveLength(1);
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should hide unknown points, show errors and block a second click', () => {
  const page = mount(ResultDialog, { props: { ...props, busy: true, error: 'Błąd' } });
  expect(page.find('.points').exists()).toBe(false);
  expect(page.get('[role=alert]').text()).toBe('Błąd');
  expect(page.findAll('.actions button:not([disabled])')).toHaveLength(0);
});
