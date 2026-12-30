import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { it, expect } from 'vitest';
import LeagueLayout from '../../src/layouts/LeagueLayout.vue';
import { makeRouter } from '../../src/router';

it('it should show one navigation menu and close the mobile drawer after selecting a page', async () => {
  const router = makeRouter(createMemoryHistory());
  const wrapper = mount(LeagueLayout, {
    global: { plugins: [createPinia(), router], stubs: { ApiStatus: true } },
    slots: { default: 'Ranking ligi' },
  });
  await router.isReady();
  expect(wrapper.get('main').text()).toBe('Ranking ligi');
  expect(wrapper.findAll('nav')).toHaveLength(1);
  const menu = wrapper.get('.mobile');
  await menu.trigger('click');
  expect(menu.attributes('aria-expanded')).toBe('true');
  expect(wrapper.get('aside').classes()).toContain('open');
  await wrapper.get('nav a').trigger('click');
  await flushPromises();
  expect(menu.attributes('aria-expanded')).toBe('false');
  expect(wrapper.get('aside').classes()).not.toContain('open');
  wrapper.unmount();
});
