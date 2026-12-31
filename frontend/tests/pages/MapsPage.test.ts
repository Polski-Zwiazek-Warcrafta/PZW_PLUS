import MapsPage from '../../src/pages/MapsPage.vue';
import { mount, flushPromises } from '@vue/test-utils';
import { it, expect, vi, beforeEach, afterEach } from 'vitest';

beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    value: vi.fn(),
    configurable: true,
  });
});

afterEach(() => {
  Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const auth = vi.hoisted(() => ({
  maps: vi.fn(),
  seasonPanel: vi.fn(),
  saveMap: vi.fn(),
  removeMap: vi.fn(),
}));

vi.mock('../../src/stores/auth', () => ({ useAuth: () => auth }));

const row = { name: 'Map', image: null, id: '1' };

beforeEach(() => {
  vi.clearAllMocks();
  auth.maps.mockResolvedValue([]);
  auth.seasonPanel.mockResolvedValue({ active: null });
});

it('it should create, edit and remove a map without an active season', async () => {
  auth.saveMap.mockResolvedValueOnce(row).mockResolvedValueOnce({ ...row, name: 'New' });
  const page = mount(MapsPage);
  await flushPromises();
  expect(page.get('.commands button').attributes('disabled')).toBeDefined();
  await page.get('.add').trigger('click');
  await page.get('input[name=name]').setValue('Map');
  await page.get('form').trigger('submit');
  await flushPromises();
  expect(page.get('.details').text()).toContain('Map');
  await page.get('.photo button').trigger('click');
  await page.get('input[name=name]').setValue('New');
  await page.get('form').trigger('submit');
  await flushPromises();
  expect(auth.saveMap).toHaveBeenCalledWith({ name: 'New', image: null }, '1');
  expect(page.get('.details').text()).toContain('New');
  await page.get('.details>button').trigger('click');
  expect(auth.removeMap).not.toHaveBeenCalled();
  await page.get('.danger').trigger('click');
  await flushPromises();
  expect(auth.removeMap).toHaveBeenCalledWith('1');
  expect(page.find('.details').exists()).toBe(false);
  page.unmount();
});

it('it should retry loading and open a temporary wheel without writing any result', async () => {
  auth.maps.mockRejectedValueOnce(new Error()).mockResolvedValueOnce([row]);
  const page = mount(MapsPage);
  await flushPromises();
  await page.get('section button').trigger('click');
  await flushPromises();
  await page.get('.commands button').trigger('click');
  expect(page.get('.disc').text()).toBe('Map');
  await page.get('dialog .primary').trigger('click');
  await page.get('dialog header button').trigger('click');
  expect(page.find('dialog').exists()).toBe(false);
  expect(auth.saveMap).not.toHaveBeenCalled();
  expect(auth.removeMap).not.toHaveBeenCalled();
  page.unmount();
});

it('it should keep a duplicate name error in the form', async () => {
  auth.saveMap.mockRejectedValueOnce(new Error('conflict'));
  const page = mount(MapsPage);
  await flushPromises();
  await page.get('.add').trigger('click');
  await page.get('[name=name]').setValue('Map');
  await page.get('form').trigger('submit');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toContain('już istnieje');
  page.unmount();
});
