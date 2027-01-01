import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ChatCommand } from '../../../src/modules/integrations/command.js';
import { createChat, parseCommand, parseLine } from '../../../src/modules/integrations/twitch.js';

const announce = vi.hoisted(() => vi.fn());

const logError = vi.hoisted(() => vi.fn());

vi.mock('../../../src/live.js', () => ({ announce }));

vi.mock('../../../src/log.js', () => ({ logError }));

const line =
  '@display-name=Kobold91;id=m1;user-id=77 :kobold91!kobold91@kobold91.tmi.twitch.tv PRIVMSG #pzw :!join';

class FakeSocket {
  sent: string[] = [];

  closed = false;

  private listeners: Record<string, (event: { data?: string }) => void> = {};

  addEventListener(name: string, listener: (event: { data?: string }) => void) {
    this.listeners[name] = listener;
  }

  send(text: string) {
    this.sent.push(text);
  }

  close() {
    this.closed = true;
  }

  emit(name: string, data?: string) {
    this.listeners[name]?.(data === undefined ? {} : { data });
  }
}

let sockets: FakeSocket[];
let commands: ChatCommand[];
let chat: ReturnType<typeof createChat>;

beforeEach(() => {
  vi.useFakeTimers();
  sockets = [];
  commands = [];

  chat = createChat(() => {
    const socket = new FakeSocket();
    sockets.push(socket);
    return socket as never;
  });

  chat.onCommand(async (command) => commands.push(command));
});

afterEach(() => {
  chat.disconnect();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function join() {
  chat.connect('pzw');
  sockets.at(-1)!.emit('open');
  sockets.at(-1)!.emit('message', '@room-id=5 :tmi.twitch.tv ROOMSTATE #pzw\r\n');
}

it('it should read tags, author and text of a chat line', () => {
  expect(parseLine(line)).toMatchObject({ login: 'kobold91', command: 'PRIVMSG', text: '!join' });
  expect(parseLine('PING :tmi.twitch.tv')).toMatchObject({
    command: 'PING',
    text: 'tmi.twitch.tv',
  });
  expect(parseLine('@a=x\\sy\\:z= PRIVMSG #a :b')?.tags).toEqual({ a: 'x y;z=' });
  expect(parseLine('')).toBeNull();
});

it.each([
  ['!join', 'join'],
  ['!LEAVE ', 'leave'],
  ['!join \u{E0000}', 'join'],
  ['!join now', undefined],
  ['please !join', undefined],
  ['!joined', undefined],
])('it should recognise %j as %s', (text, command) => {
  expect(parseCommand(line.replace('!join', text))?.command).toBe(command);
});

it('it should use the login when the display name is missing and require a user id', () => {
  expect(parseCommand(line.replace('display-name=Kobold91', 'display-name='))?.name).toBe(
    'kobold91',
  );
  expect(parseCommand(line.replace('user-id=77', 'user-id='))).toBeNull();
  expect(parseCommand(line.replace('PRIVMSG', 'NOTICE'))).toBeNull();
});

it('it should join anonymously without any key and report the connection', () => {
  expect(chat.status()).toBe('off');
  chat.connect('pzw');
  expect(chat.status()).toBe('connecting');
  sockets[0]!.emit('open');
  expect(sockets[0]!.sent[1]).toMatch(/^NICK justinfan\d{5}$/);
  expect(sockets[0]!.sent[2]).toBe('JOIN #pzw');
  expect(sockets[0]!.sent.join()).not.toContain('PASS');
  sockets[0]!.emit('message', '@room-id=5 :tmi.twitch.tv ROOMSTATE #pzw\r\n');
  expect(chat.status()).toBe('connected');
  vi.advanceTimersByTime(20_000);
  expect(chat.status()).toBe('connected');
});

it('it should report a channel that does not exist', () => {
  chat.connect('nobody');
  sockets[0]!.emit('open');
  vi.advanceTimersByTime(10_000);
  expect(chat.status()).toBe('missing');
});

it('it should pass each command once and answer pings', () => {
  join();
  sockets[0]!.emit('message', line + '\r\n' + line + '\r\nPING :tmi.twitch.tv\r\n');
  expect(commands).toEqual([
    { platform: 'twitch', command: 'join', userId: '77', login: 'kobold91', name: 'Kobold91' },
  ]);
  expect(sockets[0]!.sent).toContain('PONG :tmi.twitch.tv');
});

it('it should accept the same message again after a failed write', async () => {
  const handler = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined);
  chat.onCommand(handler);
  join();
  sockets[0]!.emit('message', line);
  await vi.advanceTimersByTimeAsync(0);
  sockets[0]!.emit('message', line);
  expect(handler).toHaveBeenCalledTimes(2);
  expect(logError).toHaveBeenCalledWith('twitch', new Error('offline'));
});

it('it should reconnect with growing delays and ignore the previous connection', () => {
  join();
  sockets[0]!.emit('close');
  expect(chat.status()).toBe('connecting');
  vi.advanceTimersByTime(1000);
  expect(sockets).toHaveLength(2);
  sockets[1]!.emit('close');
  vi.advanceTimersByTime(1999);
  expect(sockets).toHaveLength(2);
  vi.advanceTimersByTime(1);
  expect(sockets).toHaveLength(3);
  sockets[0]!.emit('message', line);
  expect(commands).toHaveLength(0);
});

it('it should replace a silent connection and obey a reconnect request', () => {
  join();
  vi.advanceTimersByTime(6 * 60_000 + 1000);
  expect(sockets[0]!.closed).toBe(true);
  expect(sockets).toHaveLength(2);
  sockets[1]!.emit('message', ':tmi.twitch.tv RECONNECT\r\n');
  vi.advanceTimersByTime(2000);
  expect(sockets).toHaveLength(3);
});

it('it should switch channels and stay off after disconnecting', () => {
  join();
  chat.connect('pzw');
  expect(sockets).toHaveLength(1);
  chat.connect('other');
  expect(sockets[0]!.closed).toBe(true);
  sockets[1]!.emit('open');
  expect(sockets[1]!.sent[2]).toBe('JOIN #other');
  chat.disconnect();
  vi.advanceTimersByTime(60_000);
  expect(sockets).toHaveLength(2);
  expect(chat.status()).toBe('off');
});

it('it should keep trying when a connection cannot be opened', () => {
  const open = vi.fn(() => {
    throw new Error('blocked');
  });
  const broken = createChat(open);
  broken.connect('pzw');
  vi.advanceTimersByTime(3000);
  expect(open).toHaveBeenCalledTimes(3);
  broken.disconnect();
});

it('it should announce every new state of the connection once', () => {
  announce.mockClear();
  join();
  expect(announce).toHaveBeenCalledTimes(2);
  sockets[0]!.emit('message', '@room-id=5 :tmi.twitch.tv ROOMSTATE #pzw\r\n');
  expect(announce).toHaveBeenCalledTimes(2);
  sockets[0]!.emit('close');
  expect(announce).toHaveBeenCalledTimes(3);
  expect(announce).toHaveBeenLastCalledWith('lobby');
});
