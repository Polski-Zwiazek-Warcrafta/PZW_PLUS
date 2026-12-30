import { once } from 'node:events';
import { afterAll, beforeAll, expect, it } from 'vitest';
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
