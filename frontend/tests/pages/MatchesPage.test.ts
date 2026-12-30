import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import MatchesPage from '../../src/pages/MatchesPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Matches', meta: { admin: true } }) }));

it('it should render matches preview content', () => {
  const page = mount(MatchesPage);
  expect(page.get('tbody tr').text()).toContain('Gnoll Wood');
  expect(page.get('tbody tr').text()).toContain('Drużyna A');
  page.unmount();
});
