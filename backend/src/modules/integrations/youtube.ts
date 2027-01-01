import type { ChatStatus } from '@pzw/shared';
import { announce } from '../../live.js';
import { logError } from '../../log.js';
import { readCommand, type ChatCommand } from './command.js';

const address = 'https://youtube.googleapis.com/youtube/v3/';
// One reading of the chat costs 5 of the 10 000 daily units, so it happens only during signups.
const readEvery = 6000;
const searchEvery = 15_000;
const retryAfter = 60_000;
const quotaRetry = 10 * 60_000;
const checkEvery = 2 * 60_000;
const timeout = 8000;

type Message = {
  id?: string;
  snippet?: { type?: string; displayMessage?: string; publishedAt?: string };
  authorDetails?: { channelId?: string; displayName?: string };
};
type Answer = {
  items?: {
    id?: string;
    contentDetails?: { videoId?: string };
    snippet?: { liveBroadcastContent?: string };
    liveStreamingDetails?: { activeLiveChatId?: string };
  }[];
};
type Page = {
  items?: Message[];
  nextPageToken?: string;
  pollingIntervalMillis?: number;
  offlineAt?: string;
};
type Setup = {
  key: string;
  // Start of the open signups, or null while they are closed.
  openedSince: () => Promise<Date | null>;
};

class Refused extends Error {
  constructor(
    readonly status: number,
    readonly reasons: string[],
  ) {
    super(['YouTube: HTTP ' + status, ...reasons].join(' '));
  }

  has(...reasons: string[]) {
    return reasons.some((reason) => this.reasons.includes(reason));
  }
}

// The channel was changed or disconnected while a request was running.
class Outdated extends Error {}

export function parseMessage(message: Message): (ChatCommand & { id: string; at: number }) | null {
  const { id, snippet, authorDetails } = message;
  if (!id || snippet?.type !== 'textMessageEvent') return null;
  const command = readCommand(snippet.displayMessage ?? '');
  const userId = authorDetails?.channelId;
  // YouTube shows the handle with "@", e.g. "@Kobold91".
  const name = authorDetails?.displayName?.trim().replace(/^@/, '');
  if (!command || !userId || !name) return null;
  const at = Date.parse(snippet.publishedAt ?? '');
  return { platform: 'youtube', id, at, command, userId, login: name, name };
}

/**
 * Reads the public chat of the current live stream. The streamer gives only the channel, the
 * server uses one free API key. Outside of signups nothing is read.
 */
export function createYoutubeChat(load: typeof fetch = (...args) => fetch(...args)) {
  let setup: Setup = { key: '', openedSince: async () => null };
  let channel = '';
  let status: ChatStatus = 'off';
  let channelId = '';
  let chatId = '';
  let pageToken = '';
  let session = 0;
  // One look for the live stream outside of signups, to show its state.
  let asked = false;
  let checkedAt = 0;
  let version = 0;
  let running = false;
  let waiting = false;
  let timer: NodeJS.Timeout | undefined;

  let handler: (command: ChatCommand) => Promise<unknown> = async () => {};

  const seen = new Set<string>();

  async function current<T>(result: Promise<T>) {
    const started = version;
    try {
      return await result;
    } finally {
      // Nothing may change the state of another channel, also after a failure.
      if (started !== version) throw new Outdated();
    }
  }

  async function request<T>(path: string, params: Record<string, string>) {
    return current(
      (async () => {
        // The key travels in a header, so it never appears in an address or a log.
        const response = await load(address + path + '?' + new URLSearchParams(params), {
          headers: { 'x-goog-api-key': setup.key },
          signal: AbortSignal.timeout(timeout),
        });
        if (response.ok) return (await response.json()) as T;
        const body = (await response.json().catch(() => null)) as {
          error?: { errors?: { reason?: string }[]; details?: { reason?: string }[] };
        } | null;
        const rows = [...(body?.error?.errors ?? []), ...(body?.error?.details ?? [])];
        throw new Refused(
          response.status,
          rows.flatMap((row) => row.reason ?? []),
        );
      })(),
    );
  }

  async function findChannel() {
    const found = await request<Answer>('channels', {
      part: 'id',
      ...(channel.startsWith('@') ? { forHandle: channel } : { id: channel }),
    });
    return found.items?.[0]?.id ?? '';
  }

  // The newest uploads contain the running stream. A search would cost a scarce daily limit.
  async function findChat() {
    let uploads: Answer;
    try {
      uploads = await request<Answer>('playlistItems', {
        part: 'contentDetails',
        playlistId: 'UU' + channelId.slice(2),
        maxResults: '50',
      });
    } catch (error) {
      // A channel without any video has no such list.
      if (error instanceof Refused && error.status === 404) return '';
      throw error;
    }
    const ids = (uploads.items ?? []).flatMap((row) => row.contentDetails?.videoId ?? []);
    if (!ids.length) return '';
    const videos = await request<Answer>('videos', {
      part: 'snippet,liveStreamingDetails',
      id: ids.join(),
    });
    const live = (videos.items ?? []).filter((row) => row.snippet?.liveBroadcastContent === 'live');
    return live.flatMap((row) => row.liveStreamingDetails?.activeLiveChatId ?? [])[0] ?? '';
  }

  async function readMessages(since: Date) {
    // Every signup starts with the recent history, limited to messages written after its start.
    if (session !== since.getTime()) {
      session = since.getTime();
      pageToken = '';
    }
    const page = await request<Page>('liveChat/messages', {
      part: 'id,snippet,authorDetails',
      liveChatId: chatId,
      maxResults: '2000',
      ...(pageToken ? { pageToken } : {}),
    });

    for (const message of page.items ?? []) {
      const found = parseMessage(message);
      if (!found || !(found.at >= since.getTime()) || seen.has(found.id)) continue;
      const { id, at: _at, ...command } = found;
      try {
        await current(handler(command));
      } catch (error) {
        if (error instanceof Outdated) throw error;
        // The same page is read again, so the command is not lost.
        void logError('youtube', error);
        return readEvery;
      }
      seen.add(id);
      if (seen.size > 2000) seen.delete(seen.values().next().value!);
    }

    pageToken = page.nextPageToken ?? '';
    if (page.offlineAt) {
      loseChat();
      return searchEvery;
    }
    return Math.max(readEvery, page.pollingIntervalMillis ?? 0);
  }

  function loseChat() {
    chatId = '';
    pageToken = '';
    status = 'waiting';
  }

  /** Does one step and answers with the delay of the next one, or nothing when there is none. */
  async function work() {
    if (!channel) return undefined;
    if (!setup.key) {
      status = 'key';
      return undefined;
    }
    const since = await current(setup.openedSince());
    if (!since && !asked) return undefined;

    channelId ||= await findChannel();
    if (!channelId) status = 'missing';
    else {
      chatId ||= await findChat();
      status = chatId ? 'connected' : 'waiting';
    }
    asked = false;
    checkedAt = Date.now();
    if (!since) return undefined;
    if (!channelId) return retryAfter;
    return chatId ? readMessages(since) : searchEvery;
  }

  function recover(error: unknown) {
    if (error instanceof Outdated) return undefined;
    checkedAt = Date.now();
    if (error instanceof Refused) {
      if (error.has('quotaExceeded', 'dailyLimitExceeded', 'RATE_LIMIT_EXCEEDED')) {
        asked = false;
        status = 'quota';
        return quotaRetry;
      }
      if (
        error.has('API_KEY_INVALID', 'accessNotConfigured', 'SERVICE_DISABLED', 'ACCESS_DENIED') ||
        error.reasons.some((reason) => reason.startsWith('API_KEY_'))
      ) {
        asked = false;
        status = 'key';
        return retryAfter;
      }
      if (error.has('pageTokenInvalid') && pageToken) {
        pageToken = '';
        return readEvery;
      }
      if (error.has('rateLimitExceeded')) return searchEvery;
      if (chatId && (error.status === 403 || error.status === 404 || error.status === 400)) {
        loseChat();
        return searchEvery;
      }
    }
    // An outage ends by itself, so the last look is repeated also outside of signups.
    asked = true;
    status = 'connecting';
    return retryAfter / 4;
  }

  function schedule(delay: number) {
    clearTimeout(timer);

    timer = setTimeout(() => void step(), delay);
  }

  async function step() {
    if (running) {
      waiting = true;
      return;
    }
    running = true;
    const started = version;
    const before = status;
    let delay: number | undefined;
    try {
      delay = await work();
    } catch (error) {
      delay = recover(error);
      if (!(error instanceof Outdated)) void logError('youtube', error);
    }
    running = false;
    if (status !== before) announce('lobby');
    if (waiting) {
      waiting = false;
      schedule(0);
    } else if (delay !== undefined && started === version) schedule(delay);
  }

  function reset() {
    version++;
    clearTimeout(timer);
    channelId = '';
    chatId = '';
    pageToken = '';
    session = 0;
    asked = false;
    seen.clear();
  }

  return {
    status: () => status,
    setup(next: Setup) {
      setup = next;
    },
    onCommand(next: typeof handler) {
      handler = next;
    },
    connect(name: string) {
      if (name === channel) return;
      reset();
      channel = name;
      status = 'connecting';
      asked = true;
      schedule(0);
    },
    disconnect() {
      reset();
      channel = '';
      status = 'off';
    },
    /** Starts reading at once when signups open. Reading ends by itself when they close. */
    wake() {
      if (channel) schedule(0);
    },
    /** Refreshes an old state while the streamer looks at it. */
    async check() {
      if (!channel || asked || running || Date.now() - checkedAt < checkEvery) return;
      if (await setup.openedSince()) return;
      checkedAt = Date.now();
      asked = true;
      chatId = '';
      schedule(0);
    },
  };
}

export const youtubeChat = createYoutubeChat();
