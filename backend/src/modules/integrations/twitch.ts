import type { ChatStatus } from '@pzw/shared';

const address = 'wss://irc-ws.chat.twitch.tv:443';
const joinTimeout = 10_000;
const idleTimeout = 6 * 60_000;
const longestDelay = 30_000;

export type ChatCommand = {
  command: 'join' | 'leave';
  userId: string;
  login: string;
  name: string;
};
type Socket = Pick<WebSocket, 'send' | 'close' | 'addEventListener'>;

/** Reads one IRC line, e.g. `@user-id=7 :kobold!kobold@host PRIVMSG #pzw :!join`. */
export function parseLine(line: string) {
  const match = /^(?:@(\S+) )?(?::(\S+) )?(\S+)(?: (.*))?$/.exec(line);
  if (!match) return null;
  const [, rawTags = '', prefix = '', command = '', rest = ''] = match;

  const tags = Object.fromEntries(
    rawTags.split(';').map((tag) => {
      const [key = '', value = ''] = tag.split(/=(.*)/s);
      return [key, value.replaceAll('\\s', ' ').replaceAll('\\:', ';')];
    }),
  );

  const split = rest.search(/(^| ):/);
  const text = split < 0 ? '' : rest.slice(rest.indexOf(':', split) + 1);
  return { tags, login: prefix.split('!')[0]!, command, text };
}

/** Recognises only a message that consists of the command itself. */
export function parseCommand(line: string): (ChatCommand & { id: string }) | null {
  const message = parseLine(line);
  if (message?.command !== 'PRIVMSG') return null;
  // Some chat clients add an invisible character to let people repeat the same message.
  const text = message.text.replace(/[\u{E0000}\u200B\u034F]/gu, '').trim();
  const command = /^!(join|leave)$/i.exec(text)?.[1]?.toLowerCase();
  const userId = message.tags['user-id'];
  if (!command || !userId || !message.login) return null;
  return {
    id: message.tags.id ?? '',
    command: command as ChatCommand['command'],
    userId,
    login: message.login,
    name: message.tags['display-name']?.trim() || message.login,
  };
}

/** Reads a public Twitch chat anonymously. Only the channel name is needed, without any key. */
export function createChat(open: (url: string) => Socket = (url) => new WebSocket(url)) {
  let channel = '';
  let status: ChatStatus = 'off';
  let socket: Socket | undefined;
  let retry: NodeJS.Timeout | undefined;
  let watchdog: NodeJS.Timeout | undefined;
  let joining: NodeJS.Timeout | undefined;
  let failures = 0;

  let handler: (command: ChatCommand) => Promise<unknown> = async () => {};

  const seen = new Set<string>();

  function stop() {
    clearTimeout(retry);
    clearTimeout(watchdog);
    clearTimeout(joining);
    const previous = socket;
    socket = undefined;
    previous?.close();
  }

  function reconnect() {
    stop();
    status = 'connecting';
    retry = setTimeout(start, Math.min(longestDelay, 1000 * 2 ** failures++));
  }

  function keepAlive() {
    clearTimeout(watchdog);
    watchdog = setTimeout(reconnect, idleTimeout);
  }

  function receive(current: Socket, line: string) {
    const message = parseLine(line);
    if (message?.command === 'PING') current.send('PONG :' + message.text);
    if (message?.command === 'RECONNECT') reconnect();
    // Twitch confirms an existing channel with its state and ignores an unknown one.
    if (message?.command === 'ROOMSTATE') {
      clearTimeout(joining);
      failures = 0;
      status = 'connected';
    }
    const command = parseCommand(line);
    if (!command) return;
    const { id, ...rest } = command;
    if (id && seen.has(id)) return;
    seen.add(id);
    if (seen.size > 500) seen.delete(seen.values().next().value!);

    handler(rest).catch(() => {
      // Let the same person try again after a failed write.
      seen.delete(id);
      console.warn('Twitch: nie udało się zapisać zgłoszenia');
    });
  }

  function start() {
    let current: Socket;
    try {
      current = open(address);
    } catch {
      reconnect();
      return;
    }
    socket = current;
    status = 'connecting';
    keepAlive();

    current.addEventListener('open', () => {
      if (socket !== current) return;
      current.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      current.send('NICK justinfan' + (10_000 + Math.floor(Math.random() * 80_000)));
      current.send('JOIN #' + channel);

      joining = setTimeout(() => {
        status = 'missing';
      }, joinTimeout);
    });

    current.addEventListener('message', (event) => {
      if (socket !== current) return;
      keepAlive();
      for (const line of String(event.data).split('\r\n')) {
        if (line && socket === current) receive(current, line);
      }
    });

    current.addEventListener('close', () => {
      if (socket === current) reconnect();
    });

    // A failed connection also fires "close", which starts the next attempt.
    current.addEventListener('error', () => {});
  }

  return {
    status: () => status,
    onCommand(next: typeof handler) {
      handler = next;
    },
    connect(name: string) {
      if (name === channel && status !== 'off') return;
      stop();
      channel = name;
      failures = 0;
      start();
    },
    disconnect() {
      stop();
      channel = '';
      status = 'off';
    },
  };
}

export const chat = createChat();
