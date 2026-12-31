import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defaultSettings } from '@pzw/shared';
import SettingsPage from '../../src/pages/SettingsPage.vue';
const auth = vi.hoisted(() => ({
  settings: vi.fn(),
  saveSettings: vi.fn(),
  seasonPanel: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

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

beforeEach(() => {
  auth.settings.mockResolvedValue(defaultSettings);
  auth.seasonPanel.mockResolvedValue({ active: null });

  auth.saveSettings.mockImplementation(async (s) => ({ ...s, version: s.version + 1 }));
});

it('it should edit points, handle conflicts and keep unsaved links separate', async () => {
  const page = mount(SettingsPage);
  await flushPromises();
  await page.get('input').setValue('https://twitch.tv/test');
  await page.get('.controls button:last-child').trigger('click');
  await page.get('[name=win]').setValue(5);
  auth.saveSettings.mockRejectedValueOnce(new Error('conflict'));
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain('Odśwież');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(auth.saveSettings).toHaveBeenCalledWith({ ...defaultSettings, win: 5 });
  await page.get('section form').trigger('submit');
  await flushPromises();
  expect(auth.saveSettings).toHaveBeenLastCalledWith(
    expect.objectContaining({
      links: expect.objectContaining({ Twitch: 'https://twitch.tv/test' }),
      version: 1,
    }),
  );
  page.unmount();
});

it('it should validate thresholds and insert a rank in descending order', async () => {
  const page = mount(SettingsPage);
  await flushPromises();
  await page.get('.controls button').trigger('click');
  await page.get('.rank-row button').trigger('click');
  await page.get('[name=threshold]').setValue(1600);
  await page.get('dialog form').trigger('submit');
  expect(page.text()).toContain('malejąco');
  expect(auth.saveSettings).not.toHaveBeenCalled();
  await page.get('[name=threshold]').setValue(1850);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.text()).toContain('1850');
  await page.get('.add').trigger('click');
  await page.get('[name=name]').setValue('Test');
  await page.get('[name=short]').setValue('TT');
  await page.get('[name=threshold]').setValue(1750);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.findAll('.rank-row')[2]?.text()).toContain('Test');
  page.unmount();
});

it('it should retry a failed request and reject unsupported artwork', async () => {
  auth.settings.mockRejectedValueOnce(new Error());
  const page = mount(SettingsPage);
  await flushPromises();
  await page.get('button').trigger('click');
  await flushPromises();
  await page.get('.controls button').trigger('click');
  await page.get('.add').trigger('click');
  const input = page.get('[type=file]');
  Object.defineProperty(input.element, 'files', {
    value: [new File(['test'], 'a.txt', { type: 'text/plain' })],
  });
  await input.trigger('change');
  expect(page.text()).toContain('PNG');
  page.unmount();
});
