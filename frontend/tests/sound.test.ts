import { afterEach, expect, it, vi } from 'vitest';
import { createWheelSound, spinSeconds, tickTimes } from '../src/sound';

afterEach(() => {
  vi.unstubAllGlobals();
});

function fakeAudio() {
  const nodes: { start: ReturnType<typeof vi.fn> }[] = [];
  const gains: { gain: { value: number } }[] = [];
  const close = vi.fn();

  const node = () => ({ connect: (target: unknown) => target });

  vi.stubGlobal(
    'AudioContext',
    class {
      currentTime = 10;

      destination = {};

      close = close;

      createGain() {
        const gain = {
          ...node(),
          gain: { value: 1, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        };
        gains.push(gain);
        return gain;
      }

      createOscillator() {
        const oscillator = { ...node(), frequency: { value: 0 }, start: vi.fn(), stop: vi.fn() };
        nodes.push(oscillator);
        return oscillator;
      }
    },
  );
  return { nodes, gains, close };
}

it('it should tick once per passed sector and slow down with the wheel', () => {
  const times = tickTimes(0, 720 + 36, 72);
  expect(times).toHaveLength(10);
  expect(times[0]).toBeGreaterThan(0);
  expect(times.at(-1)).toBeLessThan(spinSeconds);
  const gaps = times.slice(1).map((time, i) => time - times[i]!);
  expect(gaps.at(-1)).toBeGreaterThan(gaps[0]! * 3);
});

it('it should thin out ticks of a crowded wheel and stay silent without movement', () => {
  const times = tickTimes(100, 2260, 5);
  expect(times.length).toBeLessThan(432);
  for (const [i, time] of times.slice(1).entries()) {
    expect(time - times[i]!).toBeGreaterThanOrEqual(0.035);
  }
  expect(tickTimes(50, 50, 72)).toEqual([]);
});

it('it should schedule ticks and the winning sound', () => {
  const { nodes, close } = fakeAudio();
  const sound = createWheelSound(false);
  sound.spin([0, 0.5]);

  expect(nodes.map((row) => row.start.mock.calls[0]![0])).toEqual([10, 10.5]);

  sound.win();
  expect(nodes).toHaveLength(6);
  sound.close();
  expect(close).toHaveBeenCalledOnce();
});

it('it should mute and restore the volume at any moment', () => {
  const { gains } = fakeAudio();
  const sound = createWheelSound(true);
  expect(gains[0]!.gain.value).toBe(0);
  sound.mute(false);
  expect(gains[0]!.gain.value).toBe(1);
  sound.mute(true);
  expect(gains[0]!.gain.value).toBe(0);
});

it('it should do nothing in a browser without audio', () => {
  const sound = createWheelSound(false);

  expect(() => {
    sound.spin([0]);
    sound.win();
    sound.mute(true);
    sound.close();
  }).not.toThrow();
});
