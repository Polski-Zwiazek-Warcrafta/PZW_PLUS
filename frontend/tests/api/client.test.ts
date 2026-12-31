import { it, expect, vi, afterEach } from 'vitest';
import { health, seasonName } from '../../src/api/client';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('it should reject invalid health responses and HTTP failures', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ready: 1 }))
      .mockResolvedValueOnce(new Response(null, { status: 503 })),
  );
  await expect(health()).rejects.toThrow();
  await expect(health()).rejects.toThrow('HTTP 503');
});

it('it should read the season name and ignore a missing season or connection', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ name: 'Sezon 01' }))
      .mockResolvedValueOnce(Response.json(null))
      .mockRejectedValueOnce(new Error()),
  );
  expect(await seasonName()).toBe('Sezon 01');
  expect(await seasonName()).toBe('');
  expect(await seasonName()).toBe('');
});
