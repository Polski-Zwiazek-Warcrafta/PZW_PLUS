import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import PlayersPage from '../../src/pages/PlayersPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Players', meta: { admin: true } }) }));

vi.mock('../../src/stores/auth', () => ({
  useAuth: () => ({
    players: async () => [
      { nick: 'Wiking', race: 'Orki', mmr: 1500, deviation: 100, platform: 'Twitch' },
    ],
  }),
}));

it('it should render players preview content', async () => {
  const page = mount(PlayersPage);
  await flushPromises();
  expect(page.get('thead').text()).toContain('Dewiacja');
  expect(page.get('tbody tr').text()).toContain('Wiking');
  page.unmount();
});
