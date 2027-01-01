const handlers: Record<string, (topic?: string) => void> = {};

/** Stands in for the live connection, so no test opens a real one. */
export const socket = {
  connected: true,
  on(name: string, handler: (topic?: string) => void) {
    handlers[name] = handler;
  },
};

/** Delivers an event the way the server would. */
export function receive(name: 'changed' | 'connect', topic?: 'lobby' | 'league') {
  handlers[name]?.(topic);
}
