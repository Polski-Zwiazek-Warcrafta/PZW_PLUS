import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import LobbyPage from '../../src/pages/LobbyPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Lobby', meta: { admin: false } }) }));

it('it should render lobby preview content', () => {
  const page = mount(LobbyPage);
  expect(page.findAll('.reaction')).toHaveLength(4);
  expect(page.findAll('.line')).toHaveLength(8);
  expect(page.text()).toContain('Gnoll Wood');
  page.unmount();
});
