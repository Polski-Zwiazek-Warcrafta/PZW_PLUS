import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import PlayersPage from '../../src/pages/PlayersPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Players', meta: { admin: true } }) }));

it('it should render players preview content', () => {
  const page = mount(PlayersPage);
  expect(page.get('thead').text()).toContain('Dewiacja');
  expect(page.get('tbody tr').text()).toContain('Wiking');
  page.unmount();
});
