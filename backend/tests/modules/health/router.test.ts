import { once } from 'node:events';
import { afterAll, beforeAll, expect, it } from 'vitest';
import express from 'express';
import { createServer } from 'node:http';
import { healthRouter } from '../../../src/modules/health/router.js';

let ready = false;
let url: string;
const server = createServer(
  express().use(
    '/api',
    healthRouter(() => ready),
  ),
);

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
