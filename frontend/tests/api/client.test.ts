import { it, expect, vi, afterEach } from 'vitest';
import { health } from '../../src/api/client';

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
