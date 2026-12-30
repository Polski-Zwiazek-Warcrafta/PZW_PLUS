// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { createApp } from 'vue';
import ApiStatus from '../../../src/components/shared/ApiStatus.vue';

let app: ReturnType<typeof createApp> | undefined;

function renderApp() {
  const root = document.createElement('div');
  app = createApp(ApiStatus);
  app.mount(root);
  return root;
}

afterEach(() => {
  app?.unmount();
  vi.unstubAllGlobals();
});

it('it should show a connected state when the API is ready', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ ready: true }));
  vi.stubGlobal('fetch', fetchApi);
  const root = renderApp();
  expect(fetchApi).toHaveBeenCalledWith('/api/health', expect.anything());

  await vi.waitFor(() =>
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Połączono'),
  );
});

it('it should let the user retry after a network error', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce(Response.json({ ready: true })),
  );
  const root = renderApp();

  await vi.waitFor(() => expect(root.querySelector('button')).not.toBeNull());

  root.querySelector('button')?.click();

  await vi.waitFor(() => expect(root.textContent).toContain('Połączono'));

  expect(root.querySelector('button')).toBeNull();
});

it('it should offer a retry when the API responds with HTTP 503', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(Response.json({ ready: false }, { status: 503 })),
  );
  const root = renderApp();

  await vi.waitFor(() =>
    expect(root.querySelector('button')?.textContent?.trim()).toBe('Spróbuj ponownie'),
  );
});
