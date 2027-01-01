import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ErrorLog, logError } from '../src/log.js';
import { clearMemory, failWhen, useMemory } from './support/memory.js';

useMemory();

beforeEach(() => {
  vi.useFakeTimers({ now: new Date('2027-01-01T20:00:00Z'), toFake: ['Date'] });

  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  clearMemory();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('it should save the source, the place and the stack, and remove entries after 90 days', async () => {
  await logError('api', new Error('broken'), { method: 'GET', path: '/api/stats' });
  const [row] = await ErrorLog.find({});
  expect(row).toMatchObject({
    source: 'api',
    message: 'broken',
    method: 'GET',
    path: '/api/stats',
    createdAt: new Date('2027-01-01T20:00:00Z'),
  });
  expect(row!.stack).toContain('log.test.ts');
  expect(ErrorLog.collection.name).toBe('errors');

  expect(ErrorLog.schema.indexes()).toContainEqual([
    { createdAt: 1 },
    expect.objectContaining({ expireAfterSeconds: 90 * 24 * 60 * 60 }),
  ]);
});

it('it should hide passwords, tokens and keys', async () => {
  const key = 'AIza' + 'x'.repeat(35);
  const secrets = 'mongodb://demo:fake@host/db Bearer abc.def ' + key + ' pzw_session=abc-1';
  await logError('server', new Error(secrets));
  const [row] = await ErrorLog.find({});
  expect(row!.message).toBe('mongodb://***@host/db Bearer *** *** pzw_session=***');
  expect(row!.stack).not.toMatch(/fake|abc|AIza/);
});

it('it should save a repeated error once per ten minutes and shorten long ones', async () => {
  await logError('youtube', 'x'.repeat(900));
  await logError('youtube', 'x'.repeat(900));
  expect(await ErrorLog.countDocuments({})).toBe(1);
  expect((await ErrorLog.findOne({}))!.message).toHaveLength(500);
  vi.setSystemTime(Date.now() + 10 * 60_000);
  await logError('youtube', 'x'.repeat(900));
  expect(await ErrorLog.countDocuments({})).toBe(2);
});

it('it should survive a broken database and save the error when it repeats later', async () => {
  failWhen((name) => name === 'errors');

  await expect(logError('twitch', new Error('offline'))).resolves.toBeUndefined();
  failWhen(undefined);
  await logError('twitch', new Error('offline'));
  expect(await ErrorLog.countDocuments({})).toBe(1);
});
