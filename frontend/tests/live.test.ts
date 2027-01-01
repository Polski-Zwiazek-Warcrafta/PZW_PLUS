import { mount } from '@vue/test-utils';
import { io } from 'socket.io-client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useLive, watchLive } from '../src/live';
import { receive, socket } from './support/live';

const stops: (() => void)[] = [];

function watch(...topics: ('lobby' | 'league')[]) {
  const reload = vi.fn();
  stops.push(topics.length ? watchLive(reload, topics) : watchLive(reload));
  return reload;
}

function hide(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, value: hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
  socket.connected = true;
});

afterEach(() => {
  for (const stop of stops.splice(0)) stop();
  Reflect.deleteProperty(document, 'hidden');
});

it('it should share one connection and reload only the views of a changed topic', () => {
  const league = watch();
  const lobby = watch('lobby', 'league');
  expect(io).toHaveBeenCalledOnce();
  expect(io).toHaveBeenCalledWith({ path: '/api/live' });
  receive('changed', 'lobby');
  expect(league).not.toHaveBeenCalled();
  expect(lobby).toHaveBeenCalledOnce();
  receive('changed', 'league');
  expect(league).toHaveBeenCalledOnce();
  expect(lobby).toHaveBeenCalledTimes(2);
});

it('it should catch up after connecting again', () => {
  const reload = watch();
  receive('connect');
  expect(reload).toHaveBeenCalledOnce();
});

it('it should reload a hidden page once, when it is shown again', () => {
  const reload = watch();
  hide(true);
  receive('changed', 'league');
  receive('changed', 'league');
  expect(reload).not.toHaveBeenCalled();
  hide(false);
  expect(reload).toHaveBeenCalledOnce();
  hide(false);
  expect(reload).toHaveBeenCalledOnce();
});

it('it should follow changes only while the component is on screen', () => {
  const reload = vi.fn();
  const view = mount({ setup: () => useLive(reload), template: '<i />' });
  receive('changed', 'league');
  expect(reload).toHaveBeenCalledOnce();
  view.unmount();
  receive('changed', 'league');
  expect(reload).toHaveBeenCalledOnce();
});

it('it should ask from time to time only while the connection is broken', async () => {
  vi.useFakeTimers();
  vi.resetModules();
  const live = await import('../src/live');
  const reload = vi.fn();
  const stop = live.watchLive(reload);
  await vi.advanceTimersByTimeAsync(20_000);
  expect(reload).not.toHaveBeenCalled();
  socket.connected = false;
  await vi.advanceTimersByTimeAsync(20_000);
  expect(reload).toHaveBeenCalledTimes(2);
  stop();
  vi.useRealTimers();
});
