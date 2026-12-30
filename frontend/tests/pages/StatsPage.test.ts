import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import StatsPage from '../../src/pages/StatsPage.vue';

it('it should render stats preview content', () => {
  const page = mount(StatsPage);

  expect(page.findAll('h2').map((node) => node.text())).toEqual([
    'Wszyscy gracze',
    'TOP 15',
    'Rozegrane mapy',
    'Liczba graczy według rangi',
  ]);

  expect(page.findAll('tbody tr')).toHaveLength(8);
  page.unmount();
});
