import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi } from 'vitest';
import SeasonsPage from '../../src/pages/SeasonsPage.vue';
const auth = vi.hoisted(() => ({ seasonPanel: vi.fn(), startSeason: vi.fn() }));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

const active = { name: 'Liga', phase: 'league', minimumGames: 40, finalists: 15 };

it('it should show the active season and block a second start', async () => {
  auth.seasonPanel.mockResolvedValueOnce({ active });
  const page = mount(SeasonsPage);
  await flushPromises();
  expect(page.text()).toContain('Aktywny sezon');
  expect(page.text()).toContain('TOP 4 od 40 gier');
  expect(page.text()).not.toContain('zablokowane');
  expect(page.text()).not.toContain('Pula map');
  expect(page.text()).toContain('15');
  expect(page.get('.new-season button').attributes('disabled')).toBeDefined();
  page.unmount();
});

it('it should reload after an unavailable database or a concurrent start', async () => {
  auth.seasonPanel
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ active: null })
    .mockResolvedValueOnce({ active });
  auth.startSeason.mockRejectedValueOnce(new Error('active_season'));
  const page = mount(SeasonsPage, { global: { stubs: { SeasonDialog: true } } });
  await flushPromises();
  await page.get('button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak aktywnego sezonu');
  await page.get('button').trigger('click');
  page.getComponent({ name: 'SeasonDialog' }).vm.$emit('start', active);
  await flushPromises();
  expect(page.text()).toContain('Liga');
  expect(page.text()).toContain('Inny sezon');
  page.unmount();
});
