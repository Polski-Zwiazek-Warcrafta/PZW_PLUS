import { once } from 'node:events';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';

let url: string;
const server = createApp(() => true);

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
  const response = await fetch(url + '/api/health', {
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
