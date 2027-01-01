import { flushPromises, mount } from '@vue/test-utils';
import { expect, it, vi } from 'vitest';
import { seasonName } from '../../src/api/client';
import RulesPage from '../../src/pages/RulesPage.vue';

vi.mock('../../src/api/client', () => ({ seasonName: vi.fn(async () => 'Liga zimowa') }));

it('it should render the rules under the current season name', async () => {
  const page = mount(RulesPage);
  await flushPromises();
  expect(page.get('h1').text()).toBe('Zasady');
  expect(page.get('header small').text()).toContain('Liga zimowa');
  expect(page.get('header').text()).not.toContain('Podgląd');
  expect(page.text()).toContain('12. Równe traktowanie uczestników');
  expect(page.text()).toContain('!join');
  page.unmount();
});

it('it should render the rules without an active season', async () => {
  vi.mocked(seasonName).mockResolvedValueOnce('');
  const page = mount(RulesPage);
  await flushPromises();
  expect(page.get('header small').text()).toBe('Warcraft III　/　3v3');
  page.unmount();
});
