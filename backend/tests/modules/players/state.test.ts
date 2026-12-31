import { beforeEach, expect, it } from 'vitest';
import { commit } from '../../../src/db/journal.js';
import { Account, Change } from '../../../src/modules/league/models.js';
import {
  editPlayer,
  logChange,
  nextOrder,
  readChanges,
  readPlayers,
} from '../../../src/modules/players/state.js';
import { Player } from '../../../src/modules/seasons/router.js';
import { createPlayers } from '../../support/api.js';
import { clearMemory, useMemory } from '../../support/memory.js';

useMemory();

const actor = '000000000000000000000001';
const input = { nick: 'P1', race: 'Orki', mmr: 1500, deviation: 100 } as const;

beforeEach(() => {
  clearMemory();
});

it('it should list players alphabetically with their linked accounts', async () => {
  const [first] = await createPlayers(1, { nick: 'Żubr' });
  await createPlayers(1, { nick: 'Łukasz' });
  const account = {
    platform: 'twitch',
    handle: 'zubr',
    url: 'https://www.twitch.tv/zubr',
  } as const;
  await Account.create({ ...account, playerId: first!._id, externalId: '7' });
  const rows = await readPlayers();

  expect(rows.map((p) => p.nick)).toEqual(['Łukasz', 'Żubr']);

  expect(rows[1]?.accounts).toEqual([account]);
  expect(JSON.stringify(rows)).not.toContain('externalId');
});

it('it should record rating and race edits but not a new nickname alone', async () => {
  await createPlayers(1);

  const load = async () => (await Player.findOne({}))!;

  await commit(await editPlayer(await load(), { ...input, nick: 'New' }, actor));
  expect(await Change.countDocuments({})).toBe(0);
  await commit(await editPlayer(await load(), { ...input, mmr: 1600 }, actor));
  await commit(await editPlayer(await load(), { ...input, mmr: 1600, race: 'Ludzie' }, actor));
  const player = await load();
  const changes = await readChanges(player.id);

  expect(changes.map((row) => [row.before.mmr, row.after.mmr, row.after.race])).toEqual([
    [1600, 1600, 'Ludzie'],
    [1500, 1600, 'Orki'],
  ]);

  expect((await Change.find().sort({ order: 1 })).map((row) => [row.sequence, row.order])).toEqual([
    [1, 1],
    [2, 2],
  ]);

  expect(await nextOrder()).toBe(3);
});

it('it should show only manual changes in the history', async () => {
  const [player] = await createPlayers(1);
  const entry = { playerId: player!._id, actorId: actor, before: input, after: input, order: 1 };
  await commit([await logChange({ ...entry, kind: 'result' })]);
  await commit([await logChange({ ...entry, kind: 'manual' })]);
  expect(await readChanges(player!.id)).toHaveLength(1);
});
