import { beforeEach, expect, it } from 'vitest';
import { commit, drop, exclusive, Journal, put } from '../../src/db/journal.js';
import { Signup } from '../../src/modules/league/models.js';
import { Player } from '../../src/modules/seasons/router.js';
import { clearMemory, failWhen, useMemory } from '../support/memory.js';

useMemory();

const input = { nick: 'Test', race: 'Orki', mmr: 1500, deviation: 100 } as const;

beforeEach(() => {
  clearMemory();
});

it('it should save, replace and remove several documents as one change', async () => {
  const [first, second] = [new Player(input), new Player({ ...input, nick: 'Other' })];
  await commit([await put(first), await put(second)]);
  expect(await Player.countDocuments({})).toBe(2);
  const loaded = (await Player.findById(first._id))!;
  loaded.mmr = 1600;
  await commit([await put(loaded), drop(second)]);
  const rows = await Player.find();
  expect(rows).toHaveLength(1);
  expect(rows[0]?.mmr).toBe(1600);
  expect(rows[0]?.get('createdAt')).toEqual(first.get('createdAt'));
  expect(await Journal.countDocuments({})).toBe(0);
});

it('it should validate a document before anything is written', async () => {
  await expect(put(new Player({ ...input, deviation: 79 }))).rejects.toThrow('deviation');
});

it('it should leave optional fields out instead of saving empty values', async () => {
  const { doc } = await put(
    new Signup({ roundId: new Player()._id, platform: 'manual', nick: 'A', playerId: undefined }),
  );
  expect(doc).not.toHaveProperty('playerId');
});

it('it should finish an interrupted change before the next one', async () => {
  const [player, signup] = [
    new Player(input),
    new Signup({ roundId: new Player()._id, platform: 'manual', nick: 'A' }),
  ];
  const writes = [await put(player), await put(signup)];

  failWhen((name, operation) => name === 'signups' && operation === 'bulkWrite');

  await expect(exclusive(() => commit(writes))).rejects.toThrow('Storage failure');

  expect(await Signup.countDocuments({})).toBe(0);
  expect(await Journal.countDocuments({})).toBe(1);
  failWhen(undefined);
  const seen = await exclusive(() => Signup.countDocuments({}));
  expect(seen).toBe(1);
  expect(await Player.countDocuments({})).toBe(1);
  expect(await Journal.countDocuments({})).toBe(0);
});

it('it should finish a change left by a stopped server', async () => {
  const player = new Player(input);
  await Journal.create({ writes: [await put(player)] });

  // Forces the check that a fresh process makes before its first change.
  failWhen((name) => name === 'players');

  await expect(commit([await put(player), await put(player)])).rejects.toThrow();
  failWhen(undefined);

  await exclusive(async () => undefined);

  expect(await Player.countDocuments({})).toBe(1);
});

it('it should set a conflicting change aside instead of blocking the league', async () => {
  await Signup.createIndexes();
  const roundId = new Player()._id;
  const own = { roundId, platform: 'twitch', externalId: '7', nick: 'A' } as const;
  await Signup.create(own);
  const writes = [await put(new Player(input)), await put(new Signup(own))];

  await expect(exclusive(() => commit(writes))).rejects.toMatchObject({ code: 11000 });

  expect(await Journal.countDocuments({ failedAt: null })).toBe(0);

  await expect(exclusive(async () => 'next')).resolves.toBe('next');
});

it('it should run changes one after another and continue after a failure', async () => {
  const steps: string[] = [];

  const slow = exclusive(async () => {
    steps.push('start');
    await new Promise((resolve) => setTimeout(resolve, 10));
    steps.push('end');
    throw new Error('refused');
  });

  const next = exclusive(async () => steps.push('next'));
  await expect(slow).rejects.toThrow('refused');
  await next;
  expect(steps).toEqual(['start', 'end', 'next']);
});
