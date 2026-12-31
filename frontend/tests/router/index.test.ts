import { mount, flushPromises } from '@vue/test-utils';
import { createPinia } from 'pinia';
import { createMemoryHistory } from 'vue-router';
import { it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import App from '../../src/App.vue';
import { makeRouter } from '../../src/router';

// Compiling every lazy page is slow on a busy computer and is not what these tests measure.
beforeAll(async () => {
  const pages = import.meta.glob('../../src/pages/*.vue');

  await Promise.all(Object.values(pages).map((load) => load()));
}, 60000);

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

it('it should display the selected page and reserve the gallery for its own route', async () => {
  const { router, wrapper } = await renderApp();
  const links = wrapper
    .findAll('nav a')
    .map((link) => [link.text(), link.attributes('href')!] as const);
  expect(links[8]?.[0]).toBe('Sezony');
  for (const [title, path] of links) {
    await router.push(path);
    await flushPromises();
    expect(wrapper.get('h1').text()).toBe(title);
    expect(wrapper.get('main').text()).not.toContain('Kolory i typografia');
    expect(wrapper.get('nav a.router-link-active').text()).toBe(title);
  }
  await router.push('/');
  await flushPromises();
  expect(wrapper.get('main a[href="/ranking"]').text()).toContain('Gracze');
  wrapper.unmount();
});

it('it should redirect player previews away from streamer pages', async () => {
  const { router, wrapper, click } = await renderApp();
  await router.push('/gracze');
  await flushPromises();
  await click('Wyloguj');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
  await router.push('/sezony');
  await flushPromises();
  expect(router.currentRoute.value.path).toBe('/');
  expect(wrapper.findAll('nav a')).toHaveLength(8);
  wrapper.unmount();
});

it('it should pass only a valid match number to the matches page', () => {
  const router = makeRouter(createMemoryHistory());

  const read = (path: string) => {
    const route = router.resolve(path);
    const props = route.matched[0]!.props.default as (to: typeof route) => object;
    return props(route);
  };

  expect(read('/mecze?mecz=7')).toEqual({ number: 7 });

  for (const query of ['', '?mecz=', '?mecz=0', '?mecz=-1', '?mecz=1.5', '?mecz=x']) {
    expect(read('/mecze' + query)).toEqual({});
  }
});
