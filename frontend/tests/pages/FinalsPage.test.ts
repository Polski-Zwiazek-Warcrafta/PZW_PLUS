import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import FinalsPage from '../../src/pages/FinalsPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Finals', meta: { admin: false } }) }));

it('it should render finals preview content', () => {
  const page = mount(FinalsPage);
  expect(page.text()).toContain('2 : 1');
  expect(page.findAll('tbody tr')).toHaveLength(5);

  expect(page.findAll('tbody tr').filter((row) => row.text().includes('Awans'))).toHaveLength(2);

  page.unmount();
});
