import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import App from '../src/App.vue';
import { makeRouter } from '../src/router';

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) =>
      path === '/api/auth/session'
        ? Response.json({ role: 'superadmin', token: 'sample', expiresAt: Date.now() + 60000 })
        : path === '/api/admin/players'
          ? Response.json([])
          : Response.json({ ready: true }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderApp() {
  const router = makeRouter(createMemoryHistory());
  await router.push('/ui');
  const wrapper = mount(App, { global: { plugins: [router, createPinia()] } });
  await flushPromises();

  const click = async (name: string) => {
    await wrapper
      .findAll('button')
      .find((b) => b.text() === name)!
      .trigger('click');

    await flushPromises();
  };

  return { wrapper, click, router };
}

it('it should switch navigation and render all static illustrations', async () => {
  const { wrapper, click, router } = await renderApp();
  expect(wrapper.get('aside footer img').attributes('alt')).toBe('Skill issue');
  expect(wrapper.findAll('nav a')).toHaveLength(13);
  expect(wrapper.findAll('img')).toHaveLength(9);
  await router.push('/sezony');
  await flushPromises();
  expect(wrapper.get('h1').text()).toBe('Sezony');
  await router.push('/ui');
  await flushPromises();
  await click('Wyloguj');
  expect(wrapper.get('aside footer img').attributes('alt')).toBe('Skill issue');
  expect(wrapper.findAll('nav a')).toHaveLength(8);
  expect(wrapper.findAll('img')).toHaveLength(9);
  await click('Widok gracza');
  expect(wrapper.find('input[type=checkbox]').exists()).toBe(false);
  await click('Widok streamera');
  expect(wrapper.findAll('nav a')).toHaveLength(8);
  wrapper.unmount();
});
