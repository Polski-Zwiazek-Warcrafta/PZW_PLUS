import { once } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const directory = mkdtempSync(join(tmpdir(), 'pzw-site-'));
const server = createApp(() => false, undefined, true, undefined, join(directory, 'site'));
let url = '';

beforeAll(async () => {
  mkdirSync(join(directory, 'site/assets'), { recursive: true });
  writeFileSync(join(directory, 'site/index.html'), '<title>PZW+</title>');
  writeFileSync(join(directory, 'site/assets/main-1.js'), 'run()');
  writeFileSync(join(directory, '.env'), 'private');
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  url = 'http://127.0.0.1:' + (server.address() as { port: number }).port;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));

  rmSync(directory, { recursive: true });
});

it.each(['/', '/gracze', '/mecze?mecz=3'])(
  'it should answer %s with the fresh page and its policy',
  async (path) => {
    const response = await fetch(url + path);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe('<title>PZW+</title>');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-security-policy')).toContain('youtube-nocookie.com');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('strict-transport-security')).toContain('max-age');
  },
);

it('it should let browsers keep the assets', async () => {
  const response = await fetch(url + '/assets/main-1.js');
  expect(await response.text()).toBe('run()');
  expect(response.headers.get('cache-control')).toContain('immutable');
});

it.each(['/.env', '/%2e%2e/.env', '/assets/..%2f..%2f.env', '/assets/old.js', '/api', '/api/x'])(
  'it should not answer %s with a page or a private file',
  async (path) => {
    const response = await fetch(url + path);
    expect(response.status).toBeGreaterThanOrEqual(400);
    expect(await response.text()).not.toMatch(/private|PZW/);
  },
);
