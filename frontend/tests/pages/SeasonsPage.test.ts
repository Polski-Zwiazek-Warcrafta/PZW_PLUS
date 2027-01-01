import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import CloseSeasonDialog from '../../src/components/shared/CloseSeasonDialog.vue';
import SeasonsPage from '../../src/pages/SeasonsPage.vue';
const auth = vi.hoisted(() => ({
  seasonPanel: vi.fn(),
  startSeason: vi.fn(),
  changeSeason: vi.fn(),
}));

const router = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('vue-router', () => ({ useRouter: () => router }));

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
  const page = mount(SeasonsPage);
  await flushPromises();
  await page.get('button').trigger('click');
  await flushPromises();
  expect(page.text()).toContain('Brak aktywnego sezonu');
  await page.get('.new-season form').trigger('submit');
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
  [0, 15, true],
  [14, 15, true],
  [15, 15, false],
  [11, 12, true],
  [12, 12, false],
] as const)(
  'it should check %i players for %i finalists',
  async (players, finalists, insufficient) => {
    auth.seasonPanel.mockResolvedValue({ players, active: { ...active, finalists }, closed: [] });
    const page = mount(SeasonsPage);
    await flushPromises();
    expect(page.text()).not.toContain('/ 1 aktywny sezon');
    expect(page.text()).not.toContain('Do finałów brakuje');
    expect(page.find('[role=alert]').exists()).toBe(false);
    const button = page.get('.current button');
    expect(button.attributes('disabled')).toBeUndefined();
    await button.trigger('click');
    if (!insufficient) {
      expect(page.find('[role=alert]').exists()).toBe(false);
      await page.get('dialog form').trigger('submit');
      await flushPromises();
      expect(auth.changeSeason).toHaveBeenCalledWith('1', { action: 'finals' });
      expect(router.push).toHaveBeenCalledWith('/finaly');
    } else {
      expect(page.get('.current [role=alert]').text()).toBe(
        `Nie można zakończyć fazy ligowej bez ${finalists} finalistów.`,
      );
      expect(page.find('dialog').exists()).toBe(false);
      expect(auth.changeSeason).not.toHaveBeenCalled();
    }
    page.unmount();
  },
);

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
    await page.get(isActive ? '.current button:nth-child(2)' : '.archive button').trigger('click');
    const input = page.get('[name=confirmation]');
    await input.setValue('liga');
    expect(page.get('dialog button[type=submit]').attributes('disabled')).toBeDefined();
    await page.get('dialog form').trigger('submit');
    expect(auth.changeSeason).not.toHaveBeenCalled();
    await input.setValue('Liga');
    await page.get('dialog form').trigger('submit');
    await flushPromises();
    expect(auth.changeSeason).toHaveBeenCalledWith('1', { action: 'delete', name: 'Liga' });
    expect(page.find('dialog').exists()).toBe(false);
    page.unmount();
  },
);

it('it should close the finals from their result and refresh the archive', async () => {
  const running = { ...active, phase: 'finals' };
  const closed = [{ id: '1', name: 'Liga', result: { team: 'Blue', players: [], losses: 1 } }];
  auth.seasonPanel
    .mockResolvedValueOnce({ active: running, players: 15, closed: [] })
    .mockResolvedValueOnce({ active: null, players: 0, closed });
  const page = mount(SeasonsPage, { global: { stubs: { CloseSeasonDialog: true } } });
  await flushPromises();
  const buttons = page.findAll('.season-actions button');
  await buttons[1]!.trigger('click');
  expect(router.push).toHaveBeenCalledWith('/finaly');
  await buttons[0]!.trigger('click');
  const dialog = page.getComponent(CloseSeasonDialog);
  expect(dialog.props()).toEqual({ id: '1', name: 'Liga' });
  dialog.vm.$emit('closed');
  await flushPromises();
  expect(page.findComponent(CloseSeasonDialog).exists()).toBe(false);
  expect(page.text()).toContain('Sezon zapisany w Historii');
  expect(page.get('.archive').text()).toContain('Blue3 : 1');
  page.unmount();
});

it('it should edit all fields and start another season immediately after deleting the active one', async () => {
  auth.seasonPanel
    .mockResolvedValueOnce({ active, players: 0, closed: [] })
    .mockResolvedValueOnce({ active: null, players: 0, closed: [] });
  const draft = { name: 'Zima', finalists: 12, minimumGames: 0 };
  auth.startSeason.mockResolvedValueOnce({ ...active, ...draft, id: '2' });
  const page = mount(SeasonsPage);
  await flushPromises();
  expect(page.findAll('fieldset:disabled input')).toHaveLength(3);
  await page.get('.current button:nth-child(2)').trigger('click');
  await page.get('[name=confirmation]').setValue(active.name);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.findAll('fieldset:enabled input')).toHaveLength(3);
  await page.get('[name=name]').setValue('Zima');
  await page.get('[name=finalists]').setValue('12');
  await page.get('[name=minimumGames]').setValue('0');
  expect(page.find('dialog').exists()).toBe(false);
  await page.get('.new-season form').trigger('submit');
  await flushPromises();
  expect(auth.startSeason).toHaveBeenCalledWith(draft);
  expect(page.get('.current strong').text()).toBe('Zima');
  page.unmount();
});

it('it should explain that active lobbies block the finals', async () => {
  auth.seasonPanel.mockResolvedValue({ players: 15, active, closed: [] });
  auth.changeSeason.mockRejectedValueOnce(new Error('active_lobbies'));
  const page = mount(SeasonsPage);
  await flushPromises();
  await page.get('.current button').trigger('click');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toBe('Najpierw zakończ lub usuń aktywne lobby.');
  page.unmount();
});
