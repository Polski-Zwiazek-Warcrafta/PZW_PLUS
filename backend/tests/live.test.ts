import { once } from 'node:events';
import { createServer, type Server } from 'node:http';
import { io, type Socket } from 'socket.io-client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { announce, closeLive, openLive, topicOf } from '../src/live.js';

let server: Server;
let client: Socket;
let received: unknown[][];

beforeEach(async () => {
  server = createServer();
  openLive(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as { port: number };
  client = io('http://127.0.0.1:' + port, { path: '/api/live', reconnection: false });
  received = [];

  client.on('changed', (...args) => received.push(args));

  await new Promise<void>((resolve) => client.on('connect', resolve));
});

afterEach(async () => {
  client.disconnect();
  if (server.listening) await new Promise((resolve) => server.close(resolve));
});

it('it should join changes made at once into one message without any data', async () => {
  announce('lobby');
  announce('league');
  announce('lobby');

  await vi.waitFor(() => expect(received).toEqual([['league']]));

  announce('lobby');

  await vi.waitFor(() => expect(received).toEqual([['league'], ['lobby']]));
});

it('it should drop open pages, so the server can stop', async () => {
  const dropped = new Promise((resolve) => client.on('disconnect', resolve));
  const stopped = new Promise((resolve) => server.close(resolve));
  closeLive();
  await Promise.all([dropped, stopped]);
  expect(client.connected).toBe(false);
});

it.each([
  ['/lobby/start', 'lobby'],
  ['/lobby/lobbies/1/selection', 'lobby'],
  ['/lobby/lobbies/1/result', 'league'],
  ['/lobby/signups/1/player', 'league'],
  ['/lobby/signups/1/link', 'league'],
  ['/matches/1/winner', 'league'],
  ['/seasons', 'league'],
])('it should tell which views a change of %s reaches', (path, topic) => {
  expect(topicOf(path)).toBe(topic);
});
