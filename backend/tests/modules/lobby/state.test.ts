import { beforeEach, expect, it } from 'vitest';
import { Account, Round, Signup } from '../../../src/modules/league/models.js';
import {
  accountUrl,
  readLobby,
  readQueuePlayers,
  signupsOpen,
  signupsSince,
} from '../../../src/modules/lobby/state.js';
import { Enrollment } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason, signUp } from '../../support/api.js';
import { clearMemory, useMemory } from '../../support/memory.js';

useMemory();
let season: Awaited<ReturnType<typeof createSeason>>;
const empty = { round: null, signups: [], lobbies: [], editor: null, chat: 'off', youtube: 'off' };

beforeEach(async () => {
  clearMemory();
  season = await createSeason();
});

function openRound(closedAt?: Date) {
  return Round.create({ seasonId: season._id, sequence: 2, ...(closedAt ? { closedAt } : {}) });
}

it('it should build account links from the stable identity and the login', () => {
  expect(accountUrl('twitch', '1', 'kobold91')).toBe('https://www.twitch.tv/kobold91');
  expect(accountUrl('twitch', '1', 'a/b')).toBe('https://www.twitch.tv/a%2Fb');
  expect(accountUrl('youtube', 'UC1', 'Pawlik')).toBe('https://www.youtube.com/channel/UC1');
});

it('it should describe a season without rounds and an application without a season', async () => {
  expect(await readLobby()).toEqual({ ...empty, season: { name: 'Sezon 01', phase: 'league' } });
  expect(await signupsOpen()).toBe(false);
  clearMemory();
  expect(await readLobby()).toEqual({ ...empty, season: null });
});

it('it should listen only until the round is closed', async () => {
  const round = await openRound();
  expect(await signupsOpen()).toBe(true);
  expect((await readLobby()).round).toEqual({ sequence: 2, open: true, map: null });
  await Round.updateOne({ _id: round._id }, { $set: { closedAt: new Date() } });
  expect(await signupsOpen()).toBe(false);
});

it('it should separate new, returning and active players and hide consumed signups', async () => {
  const round = await openRound();
  const players = await createPlayers(3);
  await signUp(round._id, players);
  await Signup.updateOne({ playerId: players[2]!._id }, { $set: { consumedAt: new Date() } });
  await Enrollment.create({ seasonId: season._id, playerId: players[0]!._id, wins: 12, losses: 8 });
  await Signup.create({
    roundId: round._id,
    platform: 'twitch',
    externalId: '7',
    handle: 'kobold91',
    nick: 'Kobold91',
  });
  const { signups } = await readLobby();
  expect(signups).toHaveLength(3);

  const find = (nick: string) => signups.find((row) => row.nick === nick);

  expect(find('Kobold91')).toMatchObject({
    isNew: true,
    games: 0,
    winRatio: null,
    link: 'https://www.twitch.tv/kobold91',
    player: null,
  });
  expect(find('P1')).toMatchObject({ isNew: false, games: 20, winRatio: 60 });
  expect(find('P1')?.player).toMatchObject({ mmr: 1500, deviation: 100 });
  expect(find('P2')).toMatchObject({ isNew: false, games: 0, winRatio: null });
});

it('it should list queue candidates alphabetically and mark queued players', async () => {
  const round = await openRound(new Date());
  const [b] = await createPlayers(1, { nick: 'Żubr' });
  const [a] = await createPlayers(1, { nick: 'Łukasz' });
  await signUp(round._id, [b!]);
  await Account.create({
    playerId: a!._id,
    platform: 'twitch',
    externalId: '1',
    handle: 'lukasz',
    url: 'x',
  });
  expect(await readQueuePlayers()).toEqual([
    { id: a!.id, nick: 'Łukasz', platform: 'twitch', queued: false, games: 0, winRatio: null },
    { id: b!.id, nick: 'Żubr', platform: 'manual', queued: true, games: 0, winRatio: null },
  ]);
});

it('it should tell when the open league signups started', async () => {
  expect(await signupsSince()).toBeNull();
  const round = await Round.create({ seasonId: season._id, sequence: 1 });
  expect(await signupsSince()).toEqual(round.get('createdAt'));
  round.closedAt = new Date();
  await round.save();
  expect(await signupsSince()).toBeNull();
});
