import { vi } from 'vitest';

vi.mock('socket.io-client', async () => {
  const { socket } = await import('./live');
  return { io: vi.fn(() => socket) };
});
