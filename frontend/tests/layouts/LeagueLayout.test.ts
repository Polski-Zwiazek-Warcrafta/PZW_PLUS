import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { it, expect, vi } from 'vitest';
import LeagueLayout from '../../src/layouts/LeagueLayout.vue';
import { makeRouter } from '../../src/router';
import { useLobby } from '../../src/stores/lobby';

it('it should show one navigation menu and close the mobile drawer after selecting a page', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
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
  vi.unstubAllGlobals();
});

it('it should open the login dialog and enter seasons after a successful login', async () => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: vi.fn(),
  });
  let active = false;

  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      if (path.endsWith('/login')) active = true;
      return active
        ? Response.json({ role: 'superadmin', token: 'test', expiresAt: Date.now() + 60000 })
        : new Response(null, { status: 401 });
    }),
  );

  const router = makeRouter(createMemoryHistory());
  const wrapper = mount(LeagueLayout, {
    global: { plugins: [createPinia(), router], stubs: { ApiStatus: true } },
  });
  try {
    await router.isReady();
    await flushPromises();
    await wrapper.get('footer button').trigger('click');
    await wrapper.get('input[name=login]').setValue('sample');
    await wrapper.get('input[type=password]').setValue('fake');
    await wrapper.get('form').trigger('submit');

    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/sezony'));

    expect(wrapper.find('dialog').exists()).toBe(false);
  } finally {
    wrapper.unmount();
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
    vi.unstubAllGlobals();
  }
});

it('it should lock the navigation while the streamer listens for signups', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
  const router = makeRouter(createMemoryHistory());
  const pinia = createPinia();
  const wrapper = mount(LeagueLayout, {
    global: { plugins: [pinia, router], stubs: { ApiStatus: true } },
  });
  await router.isReady();
  expect(wrapper.get('aside').attributes('inert')).toBeUndefined();
  Object.defineProperty(useLobby(pinia), 'locked', { value: true });
  wrapper.vm.$forceUpdate();
  await flushPromises();
  expect(wrapper.get('aside').attributes('inert')).toBeDefined();
  expect(wrapper.get('.mobile').attributes('disabled')).toBeDefined();
  wrapper.unmount();
  vi.unstubAllGlobals();
});
