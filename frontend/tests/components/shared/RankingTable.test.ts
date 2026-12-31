import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import RankingTable from '../../../src/components/shared/RankingTable.vue';
import { standing } from '../../support/data';

const second = { ...standing, place: 2, nick: 'Rezun', kind: 'PKT' as const, form: [] };
const third = { ...second, place: 3, id: null, nick: 'Maras', wins: 0, losses: 0 };

it('it should show the form and the kind of every place to players', async () => {
  const page = mount(RankingTable, {
    props: { rows: [standing, second, third], ranks: ['PL', 'BM'], finalists: 2 },
  });
  const rows = page.findAll('tbody tr');

  expect(rows.map((row) => row.classes())).toEqual([['rated'], ['finalist', 'last'], []]);

  expect(rows[0]!.text()).toContain('66,7%');
  expect(rows[2]!.text()).toContain('—');
  expect(rows[0]!.get('.form').attributes('aria-label')).toBe('wygrana, porażka, wygrana');
  expect(rows[1]!.get('.form').attributes('aria-label')).toBe('brak gier');
  expect(rows[0]!.get('td:nth-child(4) b').attributes('style')).toContain('color');
  expect(page.text()).not.toContain('1650');
  await rows[0]!.get('button').trigger('click');
  expect(page.emitted('profile')).toEqual([[standing.id]]);
  expect(rows[2]!.find('button').exists()).toBe(false);
});

it('it should show ratings and the edit button to the streamer', async () => {
  const frozen = { ...third, mmr: null, deviation: null };
  const page = mount(RankingTable, { props: { rows: [standing, frozen], admin: true } });
  expect(page.get('thead').text()).toContain('MMRDewiacjaProfil');
  expect(page.get('tbody tr').text()).toContain('165095');
  await page.get('.edit').trigger('click');
  expect(page.emitted('edit')).toEqual([[standing]]);
  expect(page.findAll('.edit')).toHaveLength(1);
});

it('it should hide the form of archived seasons and describe an empty table', () => {
  const page = mount(RankingTable, { props: { rows: [], archive: true } });
  expect(page.get('thead').text()).not.toContain('Forma');
  expect(page.get('tbody').text()).toBe('Brak wyników');
});
