// The same curve and time as the CSS transition of the wheel.
export const spinSeconds = 3.6;
const [x1, y1, x2, y2] = [0.12, 0.65, 0.16, 1];
const shortestGap = 0.035;

function bezier(u: number, a: number, b: number) {
  return 3 * (1 - u) ** 2 * u * a + 3 * (1 - u) * u ** 2 * b + u ** 3;
}

function timeOf(progress: number) {
  let [low, high] = [0, 1];
  for (let i = 0; i < 30; i++) {
    const middle = (low + high) / 2;
    if (bezier(middle, y1, y2) < progress) low = middle;
    else high = middle;
  }
  return bezier(high, x1, x2) * spinSeconds;
}

/** Seconds at which the pointer passes from one sector to the next. */
export function tickTimes(from: number, to: number, step: number) {
  const times: number[] = [];
  for (let edge = (Math.floor(from / step) + 1) * step; edge < to; edge += step) {
    const time = timeOf((edge - from) / (to - from));
    // Many maps would merge into noise at full speed.
    if (time - (times.at(-1) ?? -1) >= shortestGap) times.push(time);
  }
  return times;
}

/** Sounds made in the browser, so there is no audio file to load. Silent where unsupported. */
export function createWheelSound(muted: boolean) {
  const context = typeof AudioContext === 'undefined' ? null : new AudioContext();
  const master = context?.createGain();
  if (context && master) {
    master.gain.value = muted ? 0 : 1;
    master.connect(context.destination);
  }

  function tone(
    type: OscillatorType,
    pitch: number,
    delay: number,
    length: number,
    volume: number,
  ) {
    if (!context || !master) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = pitch;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  return {
    spin: (times: number[]) => times.forEach((time) => tone('triangle', 1100, time, 0.04, 0.35)),
    win: () => [523, 659, 784, 1047].forEach((pitch, i) => tone('sine', pitch, i * 0.09, 0.5, 0.2)),
    mute(value: boolean) {
      if (master) master.gain.value = value ? 0 : 1;
    },
    close: () => void context?.close(),
  };
}
