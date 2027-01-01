import type { Server as HttpServer } from 'node:http';
import { livePath, type LiveTopic } from '@pzw/shared';
import { Server } from 'socket.io';

const delay = 100;
const servers = new Set<Server>();
const waiting = new Set<LiveTopic>();
let timer: NodeJS.Timeout | undefined;

function flush() {
  timer = undefined;
  const topic: LiveTopic = waiting.has('league') ? 'league' : 'lobby';
  waiting.clear();
  for (const io of servers) io.emit('changed', topic);
}

/**
 * Tells every open page that something changed. Only the topic is sent, never any data, so
 * each page asks the API for what its own session may see. Changes made at once are joined.
 */
export function announce(topic: LiveTopic) {
  waiting.add(topic);

  timer ??= setTimeout(flush, delay);
}

/** Changes of a result or a profile reach every view, the other lobby steps only the lobby. */
export function topicOf(path: string): LiveTopic {
  return path.startsWith('/lobby') && !/\/(result|player|link)$/.test(path) ? 'lobby' : 'league';
}

export function openLive(server: HttpServer) {
  const io = new Server(server, { path: livePath, serveClient: false, maxHttpBufferSize: 1000 });
  servers.add(io);

  server.on('close', () => servers.delete(io));
}

/** Open pages keep their connection, so the server cannot stop before they are dropped. */
export function closeLive() {
  for (const io of servers) io.disconnectSockets(true);
}
