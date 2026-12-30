import { once } from 'node:events';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { getConfig } from '../src/config.js';

let ready = false;
let url: string;
const server = createApp(() => ready);

beforeAll(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('Missing test server address');
  url = 'http://127.0.0.1:' + addr.port;
});

afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

it.each([true, false])(
  'it should return the correct HTTP status when database readiness is %s',
  async (state) => {
    ready = state;
    const response = await fetch(url + '/api/health');
    expect(response.status).toBe(state ? 200 : 503);
    expect(await response.json()).toEqual({ ready: state });
  },
);

it('it should reject unknown routes and unsupported methods', async () => {
  expect((await fetch(url + '/api/users')).status).toBe(404);
  expect((await fetch(url + '/api/health', { method: 'POST' })).status).toBe(405);
});

it('it should validate configuration and keep credentials out of the URI', () => {
  const env = { DB_SERV: 'localhost:27017', DB_USER: 'demo', DB_NAME: 'pzw' };

  expect(() => getConfig(env)).toThrow('DB_PASS');

  const config = getConfig({ ...env, DB_PASS: 'x@#/?' });
  expect(config.uri).toBe('mongodb://localhost:27017');
  expect(config.options.authSource).toBe('pzw');
  expect(config.options.pass).toBe('x@#/?');

  expect(() => getConfig({ ...env, DB_PASS: 'test', PORT: '0' })).toThrow('PORT');
});
