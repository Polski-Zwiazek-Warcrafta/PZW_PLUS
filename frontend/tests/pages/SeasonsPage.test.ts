import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import SeasonsPage from '../../src/pages/SeasonsPage.vue';
const auth = vi.hoisted(() => ({
  seasonPanel: vi.fn(),
  startSeason: vi.fn(),
  changeSeason: vi.fn(),
}));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

const active = { id: '1', name: 'Liga', phase: 'league', minimumGames: 40, finalists: 15 };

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

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.clearAllMocks();
});

it.each([
  [14, 15, true],
  [15, 15, false],
  [11, 12, true],
  [12, 12, false],
] as const)('it should check %i players for %i finalists', async (players, finalists, disabled) => {
  auth.seasonPanel.mockResolvedValue({ players, active: { ...active, finalists }, closed: [] });
  const page = mount(SeasonsPage);
  await flushPromises();
  expect(page.text()).not.toContain('/ 1 aktywny sezon');
  expect(page.get('.current button').element.hasAttribute('disabled')).toBe(disabled);
  if (!disabled) {
    await page.get('.current button').trigger('click');
    await page.get('form').trigger('submit');
    await flushPromises();
    expect(auth.changeSeason).toHaveBeenCalledWith('1', { action: 'finals' });
  } else expect(page.text()).toContain('brakuje 1');
  page.unmount();
});

it.each([true, false])(
  'it should require matching confirmation for active status %s',
  async (isActive) => {
    auth.seasonPanel.mockResolvedValue({
      active: isActive ? active : null,
      players: 0,
      closed: isActive ? [] : [active],
    });
    const page = mount(SeasonsPage);
    await flushPromises();
    await page.get(isActive ? '.current button:last-child' : '.archive button').trigger('click');
    const input = page.get('[name=confirmation]');
    await input.setValue('liga');
    expect(page.get('button[type=submit]').attributes('disabled')).toBeDefined();
    await page.get('form').trigger('submit');
    expect(auth.changeSeason).not.toHaveBeenCalled();
    await input.setValue('Liga');
    await page.get('form').trigger('submit');
    await flushPromises();
    expect(auth.changeSeason).toHaveBeenCalledWith('1', { action: 'delete', name: 'Liga' });
    expect(page.find('dialog').exists()).toBe(false);
    page.unmount();
  },
);

it('it should require three distinct names before closing finals', async () => {
  auth.seasonPanel.mockResolvedValue({
    active: { ...active, phase: 'finals' },
    players: 15,
    closed: [],
  });
  const page = mount(SeasonsPage);
  await flushPromises();
  await page.get('.current button').trigger('click');
  const inputs = page.findAll('input');
  for (const [i, name] of ['Blue', 'A', 'B', 'B'].entries()) await inputs[i]!.setValue(name);
  expect(page.get('button[type=submit]').attributes('disabled')).toBeDefined();
  await inputs[3]!.setValue('C');
  await page.get('form').trigger('submit');
  await flushPromises();
  expect(auth.changeSeason).toHaveBeenCalledWith('1', {
    action: 'close',
    result: { team: 'Blue', players: ['A', 'B', 'C'], losses: 0 },
  });
  page.unmount();
});
