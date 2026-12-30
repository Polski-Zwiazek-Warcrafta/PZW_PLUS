import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import HomePage from '../../src/pages/HomePage.vue';

it('it should render home preview content', () => {
  const page = mount(HomePage, {
    global: { stubs: { RouterLink: { props: ['to'], template: '<a :href="to"><slot/></a>' } } },
  });
  expect(page.get('a[href="/ranking"]').text()).toContain('Gracze');
  expect(page.get('a[href="/statystyki"]').text()).toContain('Rozegrane mecze');
  expect(page.text()).toContain('Najnowszy film');
  page.unmount();
});
