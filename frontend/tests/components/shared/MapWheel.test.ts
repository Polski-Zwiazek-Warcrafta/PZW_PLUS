import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RoundMap, WheelMap } from '@pzw/shared';
import * as wheelSound from '../../../src/sound';
import MapWheel from '../../../src/components/shared/MapWheel.vue';
import { useDialogs } from '../../support/data';

vi.mock('../../../src/sound', { spy: true });

useDialogs();

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const maps = ['A', 'B', 'C', 'D', 'E'].map((name, i) => ({ name, id: String(i) }));
const draw = vi.fn<() => Promise<RoundMap | null>>();
const refill = vi.fn<() => Promise<boolean>>();

function render(rows: WheelMap[] | null = maps, props = {}) {
  return mount(MapWheel, {
    props: { maps: rows, draw, refill, ...props },
    global: { stubs: { RouterLink: RouterLinkStub } },
  });
}

it('it should stop at the map drawn by the server and spin again from the next pool', async () => {
  const page = render();
  draw.mockReset().mockResolvedValue({ ...maps[2]!, image: null });
  expect(page.get('.subtitle').text()).toBe('Poprzednie lobby zachowają swoje mapy');
  expect(page.findAll('.disc span')).toHaveLength(5);
  await page.get('.primary').trigger('click');
  await page.get('.primary').trigger('click');
  await flushPromises();
  expect(draw).toHaveBeenCalledOnce();
  expect(page.get('.disc').attributes('style')).toContain('rotate(1980deg)');
  expect(page.find('h3').exists()).toBe(false);
  await vi.advanceTimersByTimeAsync(4000);
  expect(page.get('h2').text()).toBe('Wylosowana mapa');
  expect(page.get('h3').text()).toBe('C');
  expect(page.emitted('settled')).toHaveLength(1);

  await page.setProps({ maps: maps.filter((map) => map.name !== 'C') });

  expect(page.findAll('.disc span')).toHaveLength(4);
  draw.mockResolvedValue({ ...maps[0]!, image: 'a.jpg' });
  await page.get('.result button').trigger('click');
  await vi.advanceTimersByTimeAsync(4000);
  expect(page.get('h3').text()).toBe('A');
  expect(page.get('.result img').attributes('src')).toBe('a.jpg');
  await page.get('.primary').trigger('click');
  expect(page.emitted('close')).toHaveLength(1);
});

it('it should allow another try after a refused draw', async () => {
  draw.mockReset().mockResolvedValue(null);
  const page = render(maps, { error: 'Błąd' });
  await page.get('.primary').trigger('click');
  await flushPromises();
  expect(page.get('[role=alert]').text()).toBe('Błąd');
  expect(page.get('.primary').attributes('disabled')).toBeUndefined();
  expect(page.emitted('settled')).toBeUndefined();
});

it('it should show a map missing from the wheel without spinning to a wrong one', async () => {
  draw.mockReset().mockResolvedValue({ id: 'x', name: 'New', image: null });
  const page = render();
  await page.get('.primary').trigger('click');
  await vi.advanceTimersByTimeAsync(1);
  expect(page.get('h3').text()).toBe('New');
});

it('it should drop a pending spin when closed', async () => {
  draw.mockReset().mockResolvedValue({ ...maps[0]!, image: null });
  const page = render(maps.slice(0, 1));
  await page.get('.primary').trigger('click');
  await flushPromises();
  page.unmount();
  expect(vi.getTimerCount()).toBe(0);
  const late = render();
  void late.get('.primary').trigger('click');
  late.unmount();
  await flushPromises();
  expect(vi.getTimerCount()).toBe(0);
});

it('it should describe loading, a failure and an empty library', async () => {
  const page = render(null);
  expect(page.get('[role=status]').text()).toBe('Ładowanie map…');
  await page.setProps({ failed: true });
  await page.get('.wheel-content button').trigger('click');
  expect(page.emitted('retry')).toHaveLength(1);
  await page.setProps({ failed: false, maps: [] });
  expect(page.getComponent(RouterLinkStub).props('to')).toBe('/mapy');
  expect(page.find('.primary').exists()).toBe(false);
});

it('it should number crowded slices and support reduced motion', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));

  const rows = Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: 'Map ' + i }));
  draw.mockReset().mockResolvedValue({ ...rows[3]!, image: null });
  const page = render(rows);
  expect(page.findAll('.legend li')).toHaveLength(12);
  await page.get('.primary').trigger('click');
  await vi.advanceTimersByTimeAsync(1);
  expect(page.get('h3').text()).toBe('Map 3');
});

it('it should return from the result to a full wheel', async () => {
  draw.mockReset().mockResolvedValue({ ...maps[0]!, image: null });
  const page = render(maps.slice(0, 2));
  await page.get('.primary').trigger('click');
  await flushPromises();
  expect(page.get('.refill').attributes('disabled')).toBeDefined();
  await vi.advanceTimersByTimeAsync(4000);
  expect(page.get('h3').text()).toBe('A');

  refill.mockReset().mockImplementation(async () => {
    await page.setProps({ maps });
    return true;
  });

  await page.get('.refill').trigger('click');
  await flushPromises();
  expect(refill).toHaveBeenCalledOnce();
  expect(page.find('h3').exists()).toBe(false);
  expect(page.findAll('.disc span')).toHaveLength(5);
  expect(page.get('[role=status]').text()).toBe('Koło jest pełne. Mapy w kole: 5');
  await page.get('.primary').trigger('click');
  expect(page.find('[role=status]').exists()).toBe(false);
  page.unmount();
});

it('it should keep the result when the wheel cannot be refilled', async () => {
  draw.mockReset().mockResolvedValue({ ...maps[0]!, image: null });
  refill.mockReset().mockResolvedValue(false);
  const page = render(maps, { error: 'Błąd' });
  await page.get('.primary').trigger('click');
  await vi.advanceTimersByTimeAsync(4000);
  await page.get('.refill').trigger('click');
  await flushPromises();
  expect(page.get('h3').text()).toBe('A');
  expect(page.find('[role=status]').exists()).toBe(false);
  expect(page.get('.refill').attributes('disabled')).toBeUndefined();
});

it('it should play ticks and a final sound and remember muting', async () => {
  const sound = { spin: vi.fn(), win: vi.fn(), mute: vi.fn(), close: vi.fn() };
  const create = vi.spyOn(wheelSound, 'createWheelSound').mockClear().mockReturnValue(sound);
  localStorage.removeItem('pzw-wheel-muted');
  draw.mockReset().mockResolvedValue({ ...maps[2]!, image: null });
  const page = render();
  expect(create).not.toHaveBeenCalled();
  expect(page.get('.sound').text()).toBe('Dźwięk: wł.');
  await page.get('.primary').trigger('click');
  await flushPromises();
  expect(create).toHaveBeenCalledExactlyOnceWith(false);

  expect(sound.spin.mock.calls[0]![0].length).toBeGreaterThan(20);
  expect(sound.win).not.toHaveBeenCalled();
  await page.get('.sound').trigger('click');
  expect(sound.mute).toHaveBeenCalledWith(true);
  await vi.advanceTimersByTimeAsync(4000);
  expect(sound.win).toHaveBeenCalledOnce();
  page.unmount();
  expect(sound.close).toHaveBeenCalledOnce();
  const next = render();
  expect(next.get('.sound').attributes('aria-pressed')).toBe('false');
  await next.get('.sound').trigger('click');
  expect(localStorage.getItem('pzw-wheel-muted')).toBe('0');
  create.mockRestore();
});
