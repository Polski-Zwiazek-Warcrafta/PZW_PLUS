import { it, expect, vi } from 'vitest';
const server = vi.hoisted(() => ({ listen: vi.fn(), close: vi.fn() }));
const db = vi.hoisted(() => ({ connect: vi.fn(), disconnect: vi.fn() }));

vi.mock('../src/config.js', () => ({
  loadConfig: () => ({ port: 3000, uri: 'mongodb://localhost/test', options: {} }),
}));

vi.mock('../src/app.js', () => ({ createApp: () => server }));

vi.mock('mongoose', () => ({ default: db }));

it('it should start the local API and cancel pending database retries on shutdown', async () => {
  vi.useFakeTimers();

  vi.spyOn(console, 'log').mockImplementation(() => {});

  vi.spyOn(console, 'warn').mockImplementation(() => {});

  const signals = vi.spyOn(process, 'on');
  try {
    db.connect.mockRejectedValue(new Error('offline'));
    await import('../src/server.js');
    expect(server.listen).toHaveBeenCalledWith(3000, '127.0.0.1', expect.any(Function));
    server.listen.mock.calls[0]![2]();
    await vi.advanceTimersByTimeAsync(30000);
    expect(db.connect).toHaveBeenCalledTimes(2);
    const stop = signals.mock.calls.find(
      ([event]) => event === 'SIGTERM',
    )![1] as () => Promise<void>;
    await stop();
    await vi.advanceTimersByTimeAsync(30000);
    expect(db.connect).toHaveBeenCalledTimes(2);
    expect(db.disconnect).toHaveBeenCalledOnce();
    expect(server.close).toHaveBeenCalledOnce();
  } finally {
    for (const [event, listener] of signals.mock.calls) {
      if (event === 'SIGINT' || event === 'SIGTERM') process.off(event, listener);
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
