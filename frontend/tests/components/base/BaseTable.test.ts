import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import BaseTable from '../../../src/components/base/BaseTable.vue';

it('it should expose a keyboard accessible table with scoped headings and slotted rows', () => {
  const table = mount(BaseTable, {
    props: { headers: ['Nick', 'Gry'] },
    slots: { default: '<tr><td>Wiking</td><td>42</td></tr>' },
  });
  expect(table.attributes('tabindex')).toBe('0');
  expect(table.attributes('aria-label')).toBe('Nick, Gry');

  expect(table.findAll('th[scope=col]').map((h) => h.text())).toEqual(['Nick', 'Gry']);

  expect(table.get('tbody td').text()).toBe('Wiking');
});

it('it should turn chosen headings into sorting buttons and announce the direction', async () => {
  const table = mount(BaseTable, { props: { headers: ['Nick', 'Profil'], sortable: ['Nick'] } });
  const [nick, profile] = table.findAll('th');
  expect(profile!.find('button').exists()).toBe(false);
  expect(nick!.attributes('aria-sort')).toBeUndefined();
  await nick!.get('button').trigger('click');
  expect(table.emitted('sort')).toEqual([['Nick']]);
  await table.setProps({ sorted: { name: 'Nick', descending: false } });
  expect(nick!.attributes('aria-sort')).toBe('ascending');
  await table.setProps({ sorted: { name: 'Nick', descending: true } });
  expect(nick!.attributes('aria-sort')).toBe('descending');
  expect(profile!.attributes('aria-sort')).toBeUndefined();
});
