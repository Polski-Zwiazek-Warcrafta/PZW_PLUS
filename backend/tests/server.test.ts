import { it, expect, vi } from 'vitest';
const server = vi.hoisted(() => ({ listen: vi.fn(), close: vi.fn() }));
const chat = vi.hoisted(() => ({
  resume: vi.fn(),
  handle: vi.fn(),
  onCommand: vi.fn(),
  disconnect: vi.fn(),
}));
const youtube = vi.hoisted(() => ({
  setup: vi.fn(),
  onCommand: vi.fn(),
  disconnect: vi.fn(),
  since: vi.fn(),
}));
const live = vi.hoisted(() => ({ closeLive: vi.fn() }));
const logError = vi.hoisted(() => vi.fn());
const db = vi.hoisted(() => ({ connect: vi.fn(), disconnect: vi.fn() }));

vi.mock('../src/config.js', () => ({
  loadConfig: () => ({ port: 3000, uri: 'mongodb://localhost/test', options: {}, youtubeKey: 'k' }),
}));

vi.mock('../src/live.js', () => live);

vi.mock('../src/log.js', () => ({ logError }));

vi.mock('../src/app.js', () => ({ createApp: () => server }));

vi.mock('../src/modules/auth/router.js', () => ({ ownerId: 'owner' }));

vi.mock('../src/modules/integrations/router.js', () => ({ resumeChat: chat.resume }));

vi.mock('../src/modules/integrations/twitch.js', () => ({ chat }));

vi.mock('../src/modules/integrations/youtube.js', () => ({ youtubeChat: youtube }));

vi.mock('../src/modules/lobby/state.js', () => ({ signupsSince: youtube.since }));

vi.mock('../src/modules/lobby/chat.js', () => ({ handleCommand: chat.handle }));

vi.mock('mongoose', () => ({ default: db }));

it('it should start the local API, save a fatal error, join the saved chat and cancel pending database retries on shutdown', async () => {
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
    expect(chat.onCommand).toHaveBeenCalledWith(chat.handle);
    expect(youtube.onCommand).toHaveBeenCalledWith(chat.handle);
    expect(youtube.setup).toHaveBeenCalledWith({ key: 'k', openedSince: youtube.since });
    expect(chat.resume).not.toHaveBeenCalled();
    db.connect.mockResolvedValue(undefined);
    await vi.advanceTimersByTimeAsync(30000);
    expect(chat.resume).toHaveBeenCalledWith('owner');
    const stop = signals.mock.calls.find(
      ([event]) => event === 'SIGTERM',
    )![1] as () => Promise<void>;
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => undefined as never);
    const fail = signals.mock.calls.find(([event]) => event === 'uncaughtException')![1];
    await fail(new Error('fatal'));
    expect(logError).toHaveBeenCalledWith('server', new Error('fatal'));
    expect(exit).toHaveBeenCalledWith(1);
    await stop();
    await vi.advanceTimersByTimeAsync(30000);
    expect(db.connect).toHaveBeenCalledTimes(3);
    expect(db.disconnect).toHaveBeenCalledOnce();
    expect(server.close).toHaveBeenCalledOnce();
    expect(live.closeLive).toHaveBeenCalledOnce();
    expect(chat.disconnect).toHaveBeenCalledOnce();
    expect(youtube.disconnect).toHaveBeenCalledOnce();
  } finally {
    for (const [event, listener] of signals.mock.calls) {
      if (['SIGINT', 'SIGTERM', 'uncaughtException'].includes(String(event)))
        process.off(event, listener);
    }
    vi.restoreAllMocks();
    vi.useRealTimers();
  }
});
