import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import TierPage from '../../src/pages/TierPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Tier', meta: { admin: false } }) }));

it('it should render tier preview content', () => {
  const page = mount(TierPage);
  expect(page.findAll('.line')).toHaveLength(10);
  expect(page.get('.line').text()).toContain('Wiking');
  page.unmount();
});
