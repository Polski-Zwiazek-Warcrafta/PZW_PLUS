import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import SettingsPage from '../../src/pages/SettingsPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Settings', meta: { admin: true } }) }));

it('it should render settings preview content', () => {
  const page = mount(SettingsPage);
  expect(page.text()).toContain('Superadministrator');
  expect(page.text()).toContain('+3');
  expect(page.text()).toContain('+4');
  expect(page.text()).toContain('−1');
  page.unmount();
});
