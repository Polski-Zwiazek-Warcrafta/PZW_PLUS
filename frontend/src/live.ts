import { livePath, type LiveTopic } from '@pzw/shared';
import { io, type Socket } from 'socket.io-client';
import { onMounted, onUnmounted } from 'vue';

type View = { reload: () => unknown; topics: LiveTopic[]; stale: boolean };

const offlineInterval = 10_000;
const views = new Set<View>();
let socket: Socket | undefined;

function refresh(view: View) {
  // A hidden page catches up as soon as it is shown again.
  view.stale = document.hidden;
  if (!view.stale) void view.reload();
}

function refreshAll() {
  for (const view of views) refresh(view);
}

function open() {
  const current = io({ path: livePath });

  current.on('changed', (topic: LiveTopic) => {
    for (const view of views) if (view.topics.includes(topic)) refresh(view);
  });

  // Changes made before the connection, or while it was broken, were not announced here.
  current.on('connect', refreshAll);

  document.addEventListener('visibilitychange', () => {
    for (const view of views) if (view.stale) refresh(view);
  });

  setInterval(() => {
    if (!current.connected) refreshAll();
  }, offlineInterval);

  return current;
}

/** Runs the reload after every announced change, until the returned function is called. */
export function watchLive(reload: () => unknown, topics: LiveTopic[] = ['league']) {
  const view: View = { reload, topics, stale: false };
  views.add(view);
  socket ??= open();
  return () => {
    views.delete(view);
  };
}

/** Keeps the data of a component current for as long as it is on screen. */
export function useLive(reload: () => unknown) {
  let stop: (() => void) | undefined;

  onMounted(() => {
    stop = watchLive(reload);
  });

  onUnmounted(() => stop?.());
}
