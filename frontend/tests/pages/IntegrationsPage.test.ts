import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import IntegrationsPage from '../../src/pages/IntegrationsPage.vue';

vi.mock('vue-router', () => ({
  useRoute: () => ({ name: 'Integrations', meta: { admin: true } }),
}));

vi.mock('../../src/stores/auth', () => ({
  useAuth: () => ({
    integrations: async () => [{ platform: 'twitch', channelId: 'sample-channel' }],
  }),
}));

it('it should show the current owner channel and an unconfigured provider', async () => {
  const page = mount(IntegrationsPage);
  await flushPromises();
  expect(page.text()).toContain('sample-channel');
  expect(page.text()).toContain('Brak kanału');

  expect(page.findAll('h2').map((x) => x.text())).toEqual(['Twitch', 'YouTube']);

  expect(page.text()).toContain('!join');
  page.unmount();
});
