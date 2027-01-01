import { once } from 'node:events';
import { createServer } from 'node:http';
import express from 'express';
import { expect, it } from 'vitest';
import type { Video } from '@pzw/shared';
import { videoRouter } from '../../../src/modules/video/router.js';

const video = { id: 'bbbbbbbbbbb', title: 'Film', date: '2026-12-31T10:00:00+00:00' };

it.each<Video | null>([video, null])('it should serve the newest video %j', async (latest) => {
  const server = createServer(express().use(videoRouter(async () => latest)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('address');
  const response = await fetch('http://127.0.0.1:' + address.port);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual(latest);

  await new Promise<void>((resolve) => server.close(() => resolve()));
});
