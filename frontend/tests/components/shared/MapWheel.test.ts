import MapWheel from '../../../src/components/shared/MapWheel.vue';
import { mount } from '@vue/test-utils';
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

const maps = ['A', 'B', 'C', 'D', 'E'].map((name, i) => ({ name, id: String(i), image: null }));

it('it should align the wheel with the selected map, prevent double spins and reset on close', async () => {
  vi.useFakeTimers();
  const page = mount(MapWheel, { props: { maps } });
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.45);
  expect(page.findAll('.disc span')).toHaveLength(5);
  await page.get('.primary').trigger('click');
  expect(page.get('.primary').attributes('disabled')).toBeDefined();
  expect(page.get('.disc').attributes('style')).toContain('rotate(1980deg)');
  expect(page.find('h3').exists()).toBe(false);
  await vi.advanceTimersByTimeAsync(4000);
  expect(page.get('h3').text()).toBe('C');
  random.mockReturnValue(0);
  await page.get('.result button').trigger('click');
  await vi.advanceTimersByTimeAsync(4000);
  expect(page.get('h3').text()).toBe('A');
  await page.get('.primary').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
  page.unmount();
  const fresh = mount(MapWheel, { props: { maps } });
  expect(fresh.find('h3').exists()).toBe(false);
  fresh.unmount();
});

it('it should cancel a pending result on close and support one or zero maps', async () => {
  vi.useFakeTimers();
  const page = mount(MapWheel, { props: { maps: [] } });
  expect(page.find('.primary').exists()).toBe(false);
  await page.setProps({ maps: maps.slice(0, 1) });
  await page.get('.primary').trigger('click');
  await page.get('header button').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
  page.unmount();
  expect(vi.getTimerCount()).toBe(0);
});

it('it should number crowded slices and support reduced motion', async () => {
  vi.useFakeTimers();

  vi.stubGlobal('matchMedia', () => ({ matches: true }));

  const page = mount(MapWheel, {
    props: {
      maps: Array.from({ length: 12 }, (_, i) => ({
        id: String(i),
        name: 'Map ' + i,
        image: 'image.jpg',
      })),
    },
  });
  expect(page.findAll('.legend li')).toHaveLength(12);
  await page.get('.primary').trigger('click');
  await vi.advanceTimersByTimeAsync(1);
  expect(page.get('img').attributes('src')).toBe('image.jpg');
  page.unmount();
});
