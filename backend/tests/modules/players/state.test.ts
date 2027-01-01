import { beforeEach, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { commit } from '../../../src/db/journal.js';
import {
  Account,
  Change,
  Lobby,
  Reservation,
  Round,
  Signup,
  Tournament,
} from '../../../src/modules/league/models.js';
import { createBracket } from '../../../src/modules/finals/engine.js';
import { readFinals } from '../../../src/modules/finals/state.js';
import { readQueuePlayers } from '../../../src/modules/lobby/state.js';
import { readStats } from '../../../src/modules/stats/state.js';
import {
  editPlayer,
  logChange,
  nextOrder,
  readChanges,
  readPlayers,
  removePlayer,
  unlinkAccount,
} from '../../../src/modules/players/state.js';
import { Enrollment, Match, Player } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason } from '../../support/api.js';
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

  expect(rows[1]?.accounts).toEqual([{ ...account, id: expect.any(String) }]);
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

async function linked(externalId = '7') {
  const [player] = await createPlayers(1);
  const identity = { platform: 'twitch', externalId, handle: 'wrong' } as const;
  const account = await Account.create({ ...identity, playerId: player!._id, url: 'https://x.y' });
  return { player: player!, account, identity };
}

it('it should detach only the chosen one of several accounts on the same platform', async () => {
  const { player, account } = await linked();
  const own = { playerId: player._id, url: 'https://x.y' };
  await Account.create({ ...own, platform: 'twitch', externalId: '8', handle: 'second' });
  await Account.create({ ...own, platform: 'youtube', externalId: '7', handle: 'tube' });
  await unlinkAccount(player.id, account.id);

  expect((await readPlayers())[0]!.accounts.map((row) => row.handle)).toEqual(['second', 'tube']);

  expect(await Player.findById(player._id)).toMatchObject({ mmr: 1500, deviation: 100 });
});

it('it should return a waiting signup of the account to the new ones', async () => {
  const { player, account, identity } = await linked();
  const season = await createSeason();
  const [old, current] = await Promise.all(
    [1, 2].map((sequence) =>
      Round.create({ seasonId: season._id, sequence, closedAt: new Date() }),
    ),
  );
  const own = { ...identity, nick: 'Wrong', playerId: player._id };
  await Signup.create({ ...own, roundId: old!._id, consumedAt: new Date() });
  await Signup.create({ ...own, roundId: current!._id });
  await unlinkAccount(player.id, account.id);
  expect((await Signup.findOne({ roundId: current!._id }))?.playerId).toBeUndefined();
  expect(String((await Signup.findOne({ roundId: old!._id }))?.playerId)).toBe(player.id);
});

it('it should keep an account whose signup already plays in a lobby', async () => {
  const { player, account, identity } = await linked();
  const season = await createSeason();
  const round = await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
  const lobby = await Lobby.create({ roundId: round._id, number: 1, state: 'playing' });
  await Reservation.create({ playerId: player._id, lobbyId: lobby._id });
  const signup = { roundId: round._id, playerId: player._id, nick: 'Wrong' };
  await Signup.create({ ...signup, ...identity });
  await expect(unlinkAccount(player.id, account.id)).rejects.toThrow('taken');
  expect(await Account.countDocuments({})).toBe(1);

  // Another account of the same player did not bring them to this lobby, so it can go.
  const url = 'https://x.y';
  const other = { playerId: player._id, platform: 'twitch', externalId: '8', handle: 'b', url };
  const second = await Account.create(other as typeof other & { platform: 'twitch' });
  await unlinkAccount(player.id, second.id);
  expect(await Account.countDocuments({})).toBe(1);
  expect(String((await Signup.findOne({}))?.playerId)).toBe(player.id);
});

it('it should refuse an account of another player or an already detached one', async () => {
  const { player, account } = await linked();
  const [other] = await createPlayers(1);
  await expect(unlinkAccount(other!.id, account.id)).rejects.toThrow('missing_account');
  await unlinkAccount(player.id, account.id);
  await expect(unlinkAccount(player.id, account.id)).rejects.toThrow('missing_account');
});

async function play(seasonId: unknown, ids: unknown[], winner?: 'A' | 'B') {
  const rating = { mmr: 1500, deviation: 100 };
  const id = new mongoose.Types.ObjectId();
  return Match.create({
    seasonId,
    lobbyId: id,
    number: 1,
    order: await nextOrder(),
    round: 1,
    lobbyNumber: 1,
    playedAt: new Date(),
    map: { mapId: id, name: 'Feralas' },
    rules: { win: 3, bonus: 4, loss: -1, version: '1' },
    ...(winner ? { winner } : {}),
    players: ids.map((playerId, i) => ({
      playerId,
      race: 'Orki',
      side: i < 3 ? 'A' : 'B',
      points: 0,
      before: rating,
      after: rating,
    })),
  } as object);
}

it('it should refuse to remove a player with a match in the running season', async () => {
  const players = await createPlayers(6);
  const season = await createSeason();
  const ids = players.map((p) => p._id);
  const match = await play(season._id, ids);
  const [first] = players;
  // Even a cleared result keeps the match, so it has to be removed first.
  await expect(removePlayer(first!.id)).rejects.toThrow('has_matches');
  await Match.updateOne({ _id: match._id }, { $set: { winner: 'A' } });
  await expect(removePlayer(first!.id)).rejects.toThrow('has_matches');
  await Match.deleteOne({ _id: match._id });
  await removePlayer(first!.id);
  expect(await readPlayers()).toHaveLength(5);
  await expect(removePlayer(first!.id)).rejects.toThrow('missing_player');
});

it('it should remove a player of an earlier season and keep that season unchanged', async () => {
  const players = await createPlayers(6);
  const ids = players.map((p) => p._id);
  const old = await createSeason({ phase: 'closed' });
  await play(old._id, ids, 'A');
  await Enrollment.create({ seasonId: old._id, playerId: ids[0]!, points: 3, wins: 1 });
  await Tournament.create({
    seasonId: old._id,
    teams: [
      { name: 'Mistrzowie', players: ids.slice(0, 3) },
      { name: 'Rywale', players: ids.slice(3) },
    ],
    ...createBracket(2),
  } as object);

  const before = await readStats('all');
  await removePlayer(players[0]!.id);
  expect(await readStats('all')).toEqual(before);
  expect((await readFinals()).teams[0]!.players[0]).toMatchObject({ nick: 'P1', race: 'Orki' });

  expect((await readPlayers()).map((p) => p.nick)).not.toContain('P1');

  expect((await readQueuePlayers()).map((p) => p.nick)).not.toContain('P1');
});

it('it should release the accounts and drop the waiting signup of a removed player', async () => {
  const { player, identity } = await linked();
  const season = await createSeason();
  const round = await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
  await Signup.create({ ...identity, roundId: round._id, playerId: player._id, nick: 'Wrong' });
  await removePlayer(player.id);
  expect(await Account.countDocuments({})).toBe(0);
  expect(await Signup.countDocuments({})).toBe(0);
});

it('it should refuse to remove a player from a lobby or from the finals', async () => {
  const [inLobby, inFinals] = await createPlayers(2);
  const season = await createSeason({ phase: 'finals' });
  const id = new mongoose.Types.ObjectId();
  await Reservation.create({ playerId: inLobby!._id, lobbyId: id });
  await Tournament.create({
    seasonId: season._id,
    teams: [{ name: 'A', players: [inFinals!._id] }],
  } as object);
  await expect(removePlayer(inLobby!.id)).rejects.toThrow('taken');
  await expect(removePlayer(inFinals!.id)).rejects.toThrow('in_finals');
  expect(await readPlayers()).toHaveLength(2);
});
