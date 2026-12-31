import { mount } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import MapsPage from '../../src/pages/MapsPage.vue';

vi.mock('vue-router', () => ({ useRoute: () => ({ name: 'Maps', meta: { admin: true } }) }));

it('it should render maps preview content', () => {
  const page = mount(MapsPage);
  expect(page.findAll('section')).toHaveLength(5);
  expect(page.text()).toContain('Brak miniatury');
  expect(page.text()).not.toContain('Losuj');
  expect(page.text()).toContain('Wszystkie mapy biorą udział w losowaniu');
  expect(page.text()).not.toContain('Sezon 01');
  page.unmount();
});
