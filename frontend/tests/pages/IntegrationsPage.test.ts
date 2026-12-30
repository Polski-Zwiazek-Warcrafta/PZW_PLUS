import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import IntegrationsPage from '../../src/pages/IntegrationsPage.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'Integrations', meta: { admin: true } }),
}));

it('it should render integrations preview content', () => {
  const page = mount(IntegrationsPage);

  expect(page.findAll('h2').map((x) => x.text())).toEqual(['Twitch', 'YouTube']);

  expect(page.text()).toContain('!join');
  page.unmount();
});
