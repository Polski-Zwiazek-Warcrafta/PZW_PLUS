import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import RulesPage from '../../src/pages/RulesPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Rules', meta: { admin: false } }) }));

it('it should render rules preview content', () => {
  const page = mount(RulesPage);
  expect(page.text()).toContain('12. Równe traktowanie uczestników');
  expect(page.text()).toContain('!join');
  page.unmount();
});
