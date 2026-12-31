import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, afterEach } from 'vitest';
import HomePage from '../../src/pages/HomePage.vue';

afterEach(() => {
  vi.unstubAllGlobals();
});

it.each([null, { name: 'Liga zimowa' }])(
  'it should render home links and only an active season name for %j',
  async (season) => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementation(async (path) =>
          Response.json(
            path === '/api/community'
              ? { Twitch: 'https://twitch.tv/test', Discord: '', YouTube: '', Liquipedia: '' }
              : season,
          ),
        ),
    );

    const page = mount(HomePage, {
      global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot/></a>' } } },
    });
    await flushPromises();
    expect(page.find('h1').exists()).toBe(!!season);
    if (season) expect(page.get('h1').text()).toBe(season.name);
    expect(page.text()).not.toContain('Sezon 01');
    expect(page.get('a[href="/ranking"]').text()).toContain('Gracze');
    expect(page.get('a[href="/statystyki"]').text()).toContain('Rozegrane mecze');
    expect(page.text()).toContain('Najnowszy film');
    expect(page.get('a[target="_blank"]').attributes('href')).toBe('https://twitch.tv/test');
    page.unmount();
  },
);
