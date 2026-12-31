import { it, expect, vi, afterEach } from 'vitest';
import { createPinia } from 'pinia';
import { useAuth } from '../../src/stores/auth';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('it should restore the session in memory, attach the bearer token and expire it', async () => {
  vi.useFakeTimers();
  const store = useAuth(createPinia());
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ token: 'sample-token', role: 'superadmin', expiresAt: Date.now() + 1000 }),
    )
    .mockResolvedValueOnce(Response.json([]));
  vi.stubGlobal('fetch', request);
  await store.restore();
  expect(store.authenticated).toBe(true);
  await store.players();
  expect(request).toHaveBeenLastCalledWith(
    '/api/admin/players',
    expect.objectContaining({ headers: { Authorization: 'Bearer sample-token' } }),
  );
  expect(JSON.stringify(localStorage)).not.toContain('sample-token');
  vi.advanceTimersByTime(1001);
  expect(store.session).toBeNull();
  await expect(store.players()).rejects.toThrow('Unauthorized');
});

it('it should clear revoked sessions after an unauthorized response', async () => {
  const store = useAuth(createPinia());
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ token: 'token', role: 'superadmin', expiresAt: Date.now() + 60000 }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 401 })),
  );
  await store.restore();
  await expect(store.players()).rejects.toThrow();
  expect(store.authenticated).toBe(false);
});

it('it should prevent a stale restore from undoing logout', async () => {
  const store = useAuth(createPinia());
  let resolve!: (r: Response) => void;
  const promise = new Promise<Response>((done) => {
    resolve = done;
  });
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockReturnValueOnce(promise)
      .mockResolvedValueOnce(new Response(null, { status: 204 })),
  );
  const pending = store.restore();
  await store.logout();
  resolve(Response.json({ token: 'stale', role: 'superadmin', expiresAt: Date.now() + 60000 }));
  await pending;
  expect(store.session).toBeNull();
});
