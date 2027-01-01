import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import RaceStatsCard from '../../../src/components/shared/RaceStatsCard.vue';
import { stats } from '../../support/data';

it('it should show the number, share and win ratio of every race', () => {
  const card = mount(RaceStatsCard, { props: { title: 'TOP 15', rows: stats.everyone } });
  expect(card.get('caption').text()).toBe('TOP 15');
  const rows = card.findAll('tbody tr:not(.bar)');

  expect(rows.map((row) => row.findAll('th, td').map((cell) => cell.text()))).toEqual([
    ['Nocne elfy', '2 os.', '66,7%', '55%'],
    ['Orki', '0 os.', '0,0%', '—'],
    ['Ludzie', '1 os.', '33,3%', '48%'],
  ]);
});

it('it should draw the bar only from races with players', () => {
  const card = mount(RaceStatsCard, { props: { title: 'TOP 15', rows: stats.everyone } });

  expect(card.findAll('.bar i').map((part) => part.attributes('data-race'))).toEqual([
    'Nocne elfy',
    'Ludzie',
  ]);

  expect(card.get('.bar i').attributes('style')).toContain('flex-grow: 2');
});

it('it should not invent shares without players', () => {
  const rows = [{ race: 'Orki' as const, players: 0, winRatio: null }];
  const card = mount(RaceStatsCard, { props: { title: 'Wszyscy gracze', rows } });
  expect(card.find('.bar i').exists()).toBe(false);
  expect(card.findAll('tbody tr')[1]!.text()).toBe('Orki0 os.——');
});
