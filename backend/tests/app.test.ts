import { once } from 'node:events';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { io } from 'socket.io-client';
import { createApp } from '../src/app.js';
import { Account } from '../src/modules/league/models.js';
import { Enrollment } from '../src/modules/seasons/router.js';
import { createPlayers, createSeason, useApi } from './support/api.js';
import { clearMemory } from './support/memory.js';

let url: string;
const server = createApp(() => true);
const api = useApi();
const id = 'a'.repeat(24);

beforeAll(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Missing test server address');
  url = 'http://127.0.0.1:' + addr.port;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

it('it should reject unknown routes and unsupported methods', async () => {
  expect((await fetch(url + '/api/users')).status).toBe(404);
  expect((await fetch(url + '/api/health', { method: 'POST' })).status).toBe(405);
});

it('it should reject malformed JSON without leaking request content', async () => {
  const response = await fetch(url + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{private',
  });
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ error: 'Invalid request' });
});

it('it should serve the newest video even without the database', async () => {
  const offline = createApp(() => false);
  offline.listen(0, '127.0.0.1');
  await once(offline, 'listening');
  const address = offline.address();
  if (!address || typeof address === 'string') throw new Error('Missing test server address');
  const request = globalThis.fetch;
  const entry =
    '<entry><yt:videoId>aaaaaaaaaaa</yt:videoId><title>Film</title><published>2026-12-31</published>';
  const spy = vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input, options) =>
      String(input).includes('youtube.com') ? new Response(entry) : request(input, options),
    );
  const response = await fetch('http://127.0.0.1:' + address.port + '/api/video');
  expect(await response.json()).toEqual({ id: 'aaaaaaaaaaa', title: 'Film', date: '2026-12-31' });
  spy.mockRestore();

  await new Promise<void>((resolve) => offline.close(() => resolve()));
});

it('it should accept a live connection and announce nothing after a refused change', async () => {
  const credentials = { login: 'demo', password: 'fake' };
  const league = createApp(() => false, credentials);
  league.listen(0, '127.0.0.1');
  await once(league, 'listening');
  const base = 'http://127.0.0.1:' + (league.address() as { port: number }).port;
  const page = io(base, { path: '/api/live', reconnection: false });
  const received: unknown[][] = [];

  page.on('changed', (...args) => received.push(args));

  await new Promise<void>((resolve) => page.on('connect', resolve));
  // Nobody is signed in, so this change is refused and not announced.
  expect((await fetch(base + '/api/admin/lobby/start', { method: 'POST' })).status).toBe(401);
  await new Promise((resolve) => setTimeout(resolve, 250));
  expect(received).toEqual([]);
  page.disconnect();

  await new Promise<void>((resolve) => league.close(() => resolve()));
});

it.each([
  'GET /lobby',
  'GET /lobby/players',
  'POST /lobby/start',
  'POST /lobby/close',
  'POST /lobby/signups',
  'PUT /lobby/signups/ID/player',
  'PUT /lobby/signups/ID/link',
  'DELETE /lobby/signups/ID',
  'DELETE /lobby/signups',
  'GET /lobby/wheel',
  'POST /lobby/wheel',
  'DELETE /lobby/wheel',
  'POST /lobby/lobbies',
  'POST /lobby/lobbies/ID/result',
  'PUT /lobby/lobbies/ID/order',
  'GET /players',
  'POST /players',
  'PUT /players/ID',
  'DELETE /players/ID',
  'DELETE /players/ID/accounts/ID',
  'GET /players/ID/changes',
  'GET /matches',
  'DELETE /matches/ID',
  'PUT /matches/ID/winner',
  'DELETE /matches/ID/winner',
  'GET /integrations',
  'PUT /integrations/twitch',
  'DELETE /integrations/youtube',
  'GET /ranking',
  'GET /finals',
  'PUT /finals/teams',
  'PUT /finals/matches/ID/winner',
  'PUT /finals/matches/ID/map',
  'GET /tiers',
  'GET /settings',
  'POST /settings',
  'GET /maps',
  'POST /maps',
  'PUT /maps/ID',
  'DELETE /maps/ID',
  'GET /seasons',
  'POST /seasons',
  'POST /seasons/ID',
])('it should refuse %s without a session, also in another spelling', async (route) => {
  const [method, path] = route.replaceAll('ID', id).split(' ') as [string, string];
  for (const prefix of ['/admin', '/ADMIN', '/%61dmin']) {
    const response = await api.visit(prefix + path, method);
    expect([401, 404]).toContain(response.status);
  }
  expect((await api.visit('/admin' + path, method)).status).toBe(401);
});

it('it should refuse a large body before reading it when nobody is signed in', async () => {
  const body = JSON.stringify({ name: 'x'.repeat(5_000_000) });
  for (const path of ['/api/admin/settings', '/api/admin/maps', '/api/lobby']) {
    const response = await fetch(url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    expect(response.status).toBe(401);
  }
  const login = await fetch(url + '/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-PZW': '1' },
    body,
  });
  expect(login.status).toBe(413);
});

it('it should keep ratings and chat accounts out of every public answer', async () => {
  const [player] = await createPlayers(1, { mmr: 1234.5, deviation: 98.75 });
  const season = await createSeason();
  await Enrollment.create({ seasonId: season._id, playerId: player!._id, points: 3, wins: 1 });

  await Account.create({
    playerId: player!._id,
    platform: 'twitch',
    externalId: 'hidden-id',
    handle: 'hidden-handle',
    url: 'https://twitch.tv/hidden-handle',
  });

  const paths = ['lobby', 'matches', 'ranking', 'finals', 'stats', 'stats?scope=all', 'tiers'];
  paths.push('seasons/active', 'seasons/archive', 'community', 'ranking/players/' + player!.id);
  for (const path of paths) {
    const { status, text } = await api.visit('/' + path);
    expect([path, status]).toEqual([path, 200]);
    expect(text).not.toMatch(/1234|98\.75|hidden|"mmr"|deviation|externalId/);
  }
  expect((await api.admin('/players')).text).toMatch(/1234\.5/);
  clearMemory();
});

it('it should treat database operators in a request as invalid data', async () => {
  const filter = { $ne: null };
  const body = { nick: filter, race: 'Orki', mmr: 1000, deviation: 180 };
  expect((await api.admin('/players', 'POST', body)).status).toBe(400);
  expect((await api.admin('/lobby/signups', 'POST', { playerId: filter })).status).toBe(400);
  expect((await api.admin('/seasons/not-an-id', 'POST', { action: 'finals' })).status).toBe(400);
  // Nested parameters are never turned into objects, so this one is unknown and ignored.
  expect((await api.visit('/stats?scope[$ne]=x')).status).toBe(200);
});

it('it should send protective headers and limit logins by the address from the proxy', async () => {
  const headers = (await api.visit('/community')).response.headers;
  expect(headers.get('x-content-type-options')).toBe('nosniff');
  expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  expect(headers.get('x-powered-by')).toBeNull();
  expect(headers.get('access-control-allow-origin')).toBeNull();

  const login = (address: string) =>
    fetch(url + '/api/auth/login', {
      method: 'POST',
      headers: { 'X-PZW': '1', 'X-Forwarded-For': address },
    });

  // The visitor can write the first address, only the last one comes from the proxy.
  for (let i = 0; i < 5; i++)
    expect((await login('10.0.0.' + i + ', 203.0.113.1')).status).toBe(401);
  expect((await login('10.0.0.9, 203.0.113.1')).status).toBe(429);
  expect((await login('203.0.113.2')).status).toBe(401);
});
