import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { ChatCommand } from '../../../src/modules/integrations/command.js';
import { createYoutubeChat, parseMessage } from '../../../src/modules/integrations/youtube.js';

const announce = vi.hoisted(() => vi.fn());

const logError = vi.hoisted(() => vi.fn());

vi.mock('../../../src/live.js', () => ({ announce }));

vi.mock('../../../src/log.js', () => ({ logError }));

const channelId = 'UC' + 'a'.repeat(22);
const opened = new Date('2027-01-01T20:00:00Z');
const load = vi.fn<(url: string, options: RequestInit) => Promise<Response>>();
let chat: ReturnType<typeof createYoutubeChat>;
let commands: ChatCommand[];
let since: Date | null;
let replies: Record<string, () => Response>;

function message(id: string, text = '!join', seconds = 5) {
  return {
    id,
    snippet: {
      type: 'textMessageEvent',
      displayMessage: text,
      publishedAt: new Date(opened.getTime() + seconds * 1000).toISOString(),
    },
    authorDetails: { channelId: 'UC-' + id, displayName: '@Viewer ' + id },
  };
}

function refuse(status: number, reason: string) {
  return () => Response.json({ error: { errors: [{ reason }] } }, { status });
}

function messages(...items: object[]) {
  return () => Response.json({ items, nextPageToken: 'next', pollingIntervalMillis: 1000 });
}

beforeEach(() => {
  vi.useFakeTimers({ now: opened });
  commands = [];
  since = null;

  replies = {
    channels: () => Response.json({ items: [{ id: channelId }] }),
    playlistItems: () =>
      Response.json({
        items: [{ contentDetails: { videoId: 'v1' } }, { contentDetails: { videoId: 'v2' } }],
      }),
    videos: () =>
      Response.json({
        items: [
          {
            snippet: { liveBroadcastContent: 'upcoming' },
            liveStreamingDetails: { activeLiveChatId: 'later' },
          },
          {
            snippet: { liveBroadcastContent: 'live' },
            liveStreamingDetails: { activeLiveChatId: 'chat1' },
          },
        ],
      }),
    messages: messages(),
  };

  load
    .mockReset()
    .mockImplementation(async (url) => replies[new URL(url).pathname.split('/').at(-1)!]!());

  chat = createYoutubeChat(load as never);
  chat.setup({ key: 'test-key', openedSince: async () => since });

  chat.onCommand(async (command) => commands.push(command));
});

afterEach(() => {
  chat.disconnect();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const wait = (ms = 0) => vi.advanceTimersByTimeAsync(ms);

const calls = (path: string) =>
  load.mock.calls.map(([url]) => new URL(url)).filter((url) => url.pathname.endsWith('/' + path));

async function listen() {
  since = opened;
  chat.connect('@krolu');
  await wait();
}

it('it should read the author and ignore everything except a full command', () => {
  expect(parseMessage(message('1'))).toMatchObject({
    platform: 'youtube',
    command: 'join',
    userId: 'UC-1',
    login: 'Viewer 1',
    name: 'Viewer 1',
  });
  expect(parseMessage(message('1', 'hi !join'))).toBeNull();
  expect(parseMessage({ ...message('1'), snippet: { type: 'superChatEvent' } })).toBeNull();
  expect(parseMessage({ ...message('1'), authorDetails: {} })).toBeNull();
  expect(parseMessage({})).toBeNull();
});

it('it should find the live stream by the channel name and keep the key out of addresses', async () => {
  chat.connect('@krolu');
  expect(chat.status()).toBe('connecting');
  await wait();
  expect(chat.status()).toBe('connected');
  expect(calls('channels')[0]!.searchParams.get('forHandle')).toBe('@krolu');
  expect(calls('playlistItems')[0]!.searchParams.get('playlistId')).toBe('UU' + 'a'.repeat(22));
  expect(calls('videos')[0]!.searchParams.get('id')).toBe('v1,v2');
  for (const [url, options] of load.mock.calls) {
    expect(url).not.toContain('test-key');
    expect(options.headers).toEqual({ 'x-goog-api-key': 'test-key' });
  }
  // Closed signups cost nothing.
  await wait(60 * 60_000);
  expect(load).toHaveBeenCalledTimes(3);
});

it('it should accept a channel id', async () => {
  chat.connect(channelId);
  await wait();
  expect(calls('channels')[0]!.searchParams.get('id')).toBe(channelId);
});

it('it should read new commands once and only while signups are open', async () => {
  chat.connect('@krolu');
  await wait();
  replies.messages = messages(message('old', '!join', -5), message('1'), message('2', 'hello'));
  since = opened;
  chat.wake();
  await wait();

  expect(commands.map((row) => row.userId)).toEqual(['UC-1']);

  replies.messages = messages(message('1'), message('3', '!leave'));
  await wait(6000);

  expect(commands.map((row) => row.command)).toEqual(['join', 'leave']);

  expect(calls('messages').map((url) => url.searchParams.get('pageToken'))).toEqual([null, 'next']);

  since = null;
  await wait(6000);
  await wait(60_000);
  expect(calls('messages')).toHaveLength(2);

  // The next signups start from the history again.
  since = new Date(opened.getTime() + 60_000);
  replies.messages = messages(message('1'), message('4', '!join', 61));
  chat.wake();
  await wait();
  expect(calls('messages')[2]!.searchParams.get('pageToken')).toBeNull();

  expect(commands.map((row) => row.userId)).toEqual(['UC-1', 'UC-3', 'UC-4']);
});

it('it should respect a longer interval requested by YouTube', async () => {
  replies.messages = () => Response.json({ items: [], pollingIntervalMillis: 20_000 });
  await listen();
  await wait(19_000);
  expect(calls('messages')).toHaveLength(1);
  await wait(1000);
  expect(calls('messages')).toHaveLength(2);
});

it('it should read a page again after a failed write', async () => {
  const save = vi
    .fn()
    .mockResolvedValueOnce(1)
    .mockRejectedValueOnce(new Error('full'))
    .mockResolvedValue(1);
  chat.onCommand(save);
  replies.messages = messages(message('1'), message('2'));
  await listen();
  await wait(6000);

  expect(save.mock.calls.map(([row]) => row.userId)).toEqual(['UC-1', 'UC-2', 'UC-2']);

  expect(calls('messages')[1]!.searchParams.get('pageToken')).toBeNull();
  expect(logError).toHaveBeenCalledWith('youtube', new Error('full'));
});

it('it should wait for the stream and notice its end', async () => {
  const { videos } = replies;
  replies.videos = () => Response.json({ items: [] });
  await listen();
  expect(chat.status()).toBe('waiting');
  replies.videos = videos!;
  await wait(15_000);
  expect(chat.status()).toBe('connected');
  replies.messages = refuse(403, 'liveChatEnded');
  await wait(6000);
  expect(chat.status()).toBe('waiting');
  replies.messages = () => Response.json({ items: [], offlineAt: opened.toISOString() });
  await wait(15_000);
  expect(chat.status()).toBe('waiting');
  expect(calls('channels')).toHaveLength(1);
});

it('it should treat a channel without uploads as one without a stream', async () => {
  replies.playlistItems = refuse(404, 'playlistNotFound');
  chat.connect('@krolu');
  await wait();
  expect(chat.status()).toBe('waiting');
  expect(calls('videos')).toHaveLength(0);
});

it('it should report an unknown channel', async () => {
  replies.channels = () => Response.json({ pageInfo: {} });
  chat.connect('@nobody');
  await wait();
  expect(chat.status()).toBe('missing');
});

it('it should ask for a key without sending any request', async () => {
  chat.setup({ key: '', openedSince: async () => since });
  await listen();
  expect(chat.status()).toBe('key');
  expect(load).not.toHaveBeenCalled();
});

it('it should report a rejected key', async () => {
  replies.channels = () =>
    Response.json(
      { error: { errors: [{ reason: 'badRequest' }], details: [{ reason: 'API_KEY_INVALID' }] } },
      { status: 400 },
    );
  chat.connect('@krolu');
  await wait();
  expect(chat.status()).toBe('key');
});

it('it should rest after the daily limit is used up', async () => {
  replies.messages = refuse(403, 'quotaExceeded');
  await listen();
  expect(chat.status()).toBe('quota');
  await wait(9 * 60_000);
  expect(calls('messages')).toHaveLength(1);
  replies.messages = messages();
  await wait(60_000);
  expect(chat.status()).toBe('connected');
});

it('it should drop an expired page and slow down when asked', async () => {
  await listen();
  replies.messages = refuse(400, 'pageTokenInvalid');
  await wait(6000);
  replies.messages = refuse(403, 'rateLimitExceeded');
  await wait(6000);
  expect(calls('messages')[2]!.searchParams.get('pageToken')).toBeNull();
  expect(chat.status()).toBe('connected');
  await wait(14_000);
  expect(calls('messages')).toHaveLength(3);
});

it('it should recover after an outage, also outside of signups', async () => {
  load.mockRejectedValueOnce(new Error('offline'));
  chat.connect('@krolu');
  await wait();
  expect(chat.status()).toBe('connecting');
  await wait(15_000);
  expect(chat.status()).toBe('connected');
});

it('it should ignore the answer about a channel that was changed meanwhile', async () => {
  let answer = (_: Response) => {};

  load.mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)));

  chat.connect('@old');
  await wait();
  chat.connect('@new');
  await wait();
  answer(Response.json({ items: [] }));
  await wait();

  expect(calls('channels').map((url) => url.searchParams.get('forHandle'))).toEqual([
    '@old',
    '@new',
  ]);

  expect(chat.status()).toBe('connected');
  chat.disconnect();
  expect(chat.status()).toBe('off');
  chat.wake();
  await wait(60_000);
  expect(calls('channels')).toHaveLength(2);
});

it('it should refresh an old state on demand, but not during signups', async () => {
  chat.connect('@krolu');
  await wait();
  await chat.check();
  await wait();
  expect(calls('videos')).toHaveLength(1);
  await wait(2 * 60_000);
  replies.videos = () => Response.json({ items: [] });
  await Promise.all([chat.check(), chat.check()]);
  await wait();
  expect(calls('videos')).toHaveLength(2);
  expect(chat.status()).toBe('waiting');
  await wait(2 * 60_000);
  since = opened;
  await chat.check();
  await wait();
  expect(calls('videos')).toHaveLength(2);
});

it('it should announce a new state of the chat, but not every reading', async () => {
  announce.mockClear();
  await listen();
  expect(announce).toHaveBeenCalledExactlyOnceWith('lobby');
  await wait(30_000);
  expect(announce).toHaveBeenCalledOnce();
  replies.messages = refuse(403, 'quotaExceeded');
  await wait(10_000);
  expect(chat.status()).toBe('quota');
  expect(announce).toHaveBeenCalledTimes(2);
});
