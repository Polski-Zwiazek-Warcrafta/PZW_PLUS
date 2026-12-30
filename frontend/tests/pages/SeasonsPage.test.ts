import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import SeasonsPage from '../../src/pages/SeasonsPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Seasons', meta: { admin: true } }) }));

it('it should render seasons preview content', () => {
  const page = mount(SeasonsPage);
  expect(page.text()).toContain('Aktywny sezon');
  expect(page.text()).toContain('40 gier');
  expect(page.text()).toContain('15');
  page.unmount();
});
