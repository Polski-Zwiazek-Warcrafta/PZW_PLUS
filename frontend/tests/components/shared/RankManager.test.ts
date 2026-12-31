import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';
import { defaultSettings } from '@pzw/shared';
import RankManager from '../../../src/components/shared/RankManager.vue';

const auth = vi.hoisted(() => ({
  settings: vi.fn(),
  saveSettings: vi.fn(),
}));

vi.mock('../../../src/stores/auth', () => ({ useAuth: () => auth }));

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
  auth.settings.mockResolvedValue(defaultSettings);

  auth.saveSettings.mockImplementation(async (s) => ({ ...s, version: s.version + 1 }));
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.resetAllMocks();
});

async function render(props: { short?: string } = {}) {
  const page = mount(RankManager, { props });
  await flushPromises();
  return page;
}

it('it should list every rank with its threshold', async () => {
  const page = await render();
  const rows = page.findAll('tbody tr').map((row) => row.findAll('td').map((cell) => cell.text()));
  expect(rows).toHaveLength(13);
  expect(rows[3]).toEqual(['BM', 'Blademaster', '1600', 'Edytuj']);
  page.unmount();
});

it('it should add a rank in descending order and confirm the save', async () => {
  const page = await render();
  await page.get('.add').trigger('click');
  await page.get('[name=name]').setValue('Test');
  await page.get('[name=short]').setValue('TT');
  await page.get('[name=threshold]').setValue(1750);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.findAll('tbody tr')[2]?.text()).toContain('Test');
  expect(page.get('h2').text()).toBe('Rangi');
  expect(page.emitted('saved')).toEqual([['Zapisano rangę']]);
  page.unmount();
});

it('it should move an edited rank and reject a duplicate threshold', async () => {
  const page = await render();
  await page.get('[aria-label="Edytuj rangę PL+"]').trigger('click');
  await page.get('[name=threshold]').setValue(1600);
  await page.get('dialog form').trigger('submit');
  expect(page.get('[role=alert]').text()).toContain('Progi MMR muszą być różne');
  expect(auth.saveSettings).not.toHaveBeenCalled();
  await page.get('[name=threshold]').setValue(1650);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.findAll('tbody tr')[2]?.text()).toContain('PL+');
  page.unmount();
});

it('it should remove a rank only after confirmation', async () => {
  const page = await render();
  await page.get('[aria-label="Edytuj rangę MU"]').trigger('click');
  await page.get('.remove').trigger('click');
  expect(auth.saveSettings).not.toHaveBeenCalled();
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(12);
  expect(page.emitted('saved')).toEqual([['Usunięto rangę']]);
  page.unmount();
});

it('it should remove a rank from the list and return there when cancelled', async () => {
  const page = await render();
  await page.get('[aria-label="Usuń rangę MU"]').trigger('click');
  expect(page.get('dialog').text()).toContain('Usunąć rangę „MU”?');
  await page.get('.actions button').trigger('click');
  expect(page.get('h2').text()).toBe('Rangi');
  expect(auth.saveSettings).not.toHaveBeenCalled();
  await page.get('[aria-label="Usuń rangę MU"]').trigger('click');
  await page.get('dialog .danger').trigger('click');
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(12);
  expect(page.find('[aria-label="Usuń rangę MU"]').exists()).toBe(false);
  expect(page.emitted('saved')).toEqual([['Usunięto rangę']]);
  page.unmount();
});

it('it should keep the last remaining rank', async () => {
  auth.settings.mockResolvedValue({ ...defaultSettings, ranks: [defaultSettings.ranks[0]!] });
  const page = await render();
  expect(page.find('.bin').exists()).toBe(false);
  await page.get('.edit').trigger('click');
  expect(page.find('.remove').exists()).toBe(false);
  page.unmount();
});

it.each([
  ['conflict', 'Odśwież stronę'],
  ['Unavailable', 'Nie udało się zapisać rang'],
])('it should keep the form open after a %s error', async (message, copy) => {
  auth.saveSettings.mockRejectedValue(new Error(message));
  const page = await render();
  await page.get('.edit').trigger('click');
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.get('dialog [role=alert]').text()).toContain(copy);
  page.unmount();
});

it('it should retry after a failed load', async () => {
  auth.settings.mockRejectedValueOnce(new Error());
  const page = await render();
  expect(page.get('[role=alert]').text()).toBe('Nie udało się pobrać rang.');
  await page.get('.p-6 button').trigger('click');
  await flushPromises();
  expect(page.findAll('tbody tr')).toHaveLength(13);
  page.unmount();
});

it('it should open one rank directly and close after saving or cancelling', async () => {
  const page = await render({ short: 'BM' });
  expect(page.get<HTMLInputElement>('[name=name]').element.value).toBe('Blademaster');
  await page.get('.actions button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
  await page.get('dialog form').trigger('submit');
  await flushPromises();
  expect(page.emitted('close')).toHaveLength(2);
  page.unmount();
});

it('it should return to the form when removal is cancelled', async () => {
  const page = await render();
  await page.get('.edit').trigger('click');
  await page.get('.remove').trigger('click');
  await page.get('.actions button').trigger('click');
  expect(page.get('h2').text()).toBe('Edytuj rangę');
  expect(auth.saveSettings).not.toHaveBeenCalled();
  page.unmount();
});
