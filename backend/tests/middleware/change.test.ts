import { afterEach, expect, it, vi } from 'vitest';
import type { Request, Response } from 'express';
import { Refusal, requireId, requireReady, respond } from '../../src/middleware/change.js';
import { useMemory } from '../support/memory.js';

useMemory();

function reply() {
  const res = { sendStatus: vi.fn(), json: vi.fn(), status: vi.fn() };
  res.status.mockReturnValue(res);
  return res;
}

afterEach(() => {
  vi.restoreAllMocks();
});

it('it should pass requests only with a ready database', () => {
  const [res, next] = [reply(), vi.fn()];

  requireReady(() => false)({} as Request, res as unknown as Response, next);

  expect(res.sendStatus).toHaveBeenCalledWith(503);

  requireReady(() => true)({} as Request, res as unknown as Response, next);

  expect(next).toHaveBeenCalledOnce();
});

it('it should accept only complete database identifiers', () => {
  const [res, next] = [reply(), vi.fn()];
  for (const id of ['x', 'a'.repeat(23), 'a'.repeat(24)]) {
    requireId({ params: { id } } as unknown as Request, res as unknown as Response, next);
  }
  expect(res.sendStatus).toHaveBeenCalledTimes(2);
  expect(next).toHaveBeenCalledOnce();
});

it('it should answer with the fresh state, a refusal or a duplicate', async () => {
  const run = async (change: () => Promise<unknown>) => {
    const res = reply();

    await respond(res as unknown as Response, change, async () => 'fresh');

    return res;
  };

  expect((await run(async () => undefined)).json).toHaveBeenCalledWith('fresh');

  const refused = await run(async () => {
    throw new Refusal(409, 'full');
  });

  expect(refused.status).toHaveBeenCalledWith(409);
  expect(refused.json).toHaveBeenCalledExactlyOnceWith({ error: 'full' });

  const duplicate = await run(async () => {
    throw Object.assign(new Error(), { code: 11000 });
  });

  expect(duplicate.json).toHaveBeenCalledWith({ error: 'duplicate' });

  await expect(
    run(async () => {
      throw new Error('unexpected');
    }),
  ).rejects.toThrow('unexpected');
});
