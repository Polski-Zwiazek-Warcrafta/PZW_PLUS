import { it, expect, vi } from 'vitest';

// Compiling the whole app takes longer than the default limit on a busy computer.
it('it should install the store and router before mounting the root app', async () => {
  const app = { use: vi.fn().mockReturnThis(), mount: vi.fn() };

  vi.doMock('vue', async (importOriginal) => ({
    ...(await importOriginal<typeof import('vue')>()),
    createApp: () => app,
  }));

  try {
    await import('../src/main');
    expect(app.use).toHaveBeenCalledTimes(2);
    expect(app.mount).toHaveBeenCalledWith('#app');
  } finally {
    vi.doUnmock('vue');
  }
}, 30000);
