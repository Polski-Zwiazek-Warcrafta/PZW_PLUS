import { beforeEach, expect, it, vi } from 'vitest';
import { Account, Round, Signup } from '../../../src/modules/league/models.js';
import { handleCommand } from '../../../src/modules/lobby/chat.js';
import { createPlayers, createSeason, signUp, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const announce = vi.hoisted(() => vi.fn());

vi.mock('../../../src/live.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  announce,
}));

const { admin, change } = useApi();
const kobold = { userId: '77', login: 'kobold91', name: 'Kobold91' };

beforeEach(async () => {
  clearMemory();
  await createSeason();
});

function say(
  command: 'join' | 'leave',
  person = kobold,
  platform: 'twitch' | 'youtube' = 'twitch',
) {
  return handleCommand({ platform, command, ...person });
}

async function list() {
  return (await admin('/lobby')).body.signups as { nick: string; isNew: boolean }[];
}

it('it should add each viewer once and only while signups are open', async () => {
  await say('join');
  expect(await Signup.countDocuments({})).toBe(0);
  await change('/start');
  await Promise.all([say('join'), say('join'), say('join', { ...kobold, userId: '78' })]);
  expect(await list()).toHaveLength(2);
  await change('/close');
  await say('join', { ...kobold, userId: '79' });
  await say('leave');
  expect(await list()).toHaveLength(2);
});

it('it should remove only the own signup of the current round', async () => {
  await change('/start');
  await say('join');
  await change('/close');
  await change('/start');
  await say('join');
  await say('join', { userId: '78', login: 'other', name: 'Other' });
  await say('leave');

  expect((await list()).map((row) => row.nick)).toEqual(['Other']);

  expect(await Signup.countDocuments({})).toBe(2);
  await say('leave');
  await say('join');
  expect(await list()).toHaveLength(2);
});

it('it should recognise a returning player by the account id after a rename', async () => {
  const [player] = await createPlayers(1, { nick: 'Kobold' });
  await Account.create({
    playerId: player!._id,
    platform: 'twitch',
    externalId: '77',
    handle: 'oldname',
    url: 'https://www.twitch.tv/oldname',
  });
  await change('/start');
  await say('join');
  expect(await list()).toEqual([expect.objectContaining({ nick: 'Kobold', isNew: false })]);
  expect(await Account.findOne({})).toMatchObject({
    handle: 'kobold91',
    url: 'https://www.twitch.tv/kobold91',
  });
});

it('it should never match a new account by nickname', async () => {
  await createPlayers(1, { nick: 'Kobold91' });
  await change('/start');
  await say('join');
  expect((await list())[0]?.isNew).toBe(true);
});

it('it should ignore a join of a player who is already on the list', async () => {
  const [player] = await createPlayers(1);
  await Account.create({
    playerId: player!._id,
    platform: 'twitch',
    externalId: '77',
    handle: 'kobold91',
    url: 'x',
  });
  await change('/start');
  const round = await Round.findOne({});
  await signUp(round!._id, [player!]);
  await expect(say('join')).resolves.toBeUndefined();
  expect(await list()).toHaveLength(1);
});

it('it should keep both platforms in one queue and never mix their accounts', async () => {
  const [player] = await createPlayers(1, { nick: 'Kobold' });
  await Account.create({
    playerId: player!._id,
    platform: 'youtube',
    externalId: '77',
    handle: 'old',
    url: 'x',
  });
  await change('/start');
  await say('join');
  await say('join', kobold, 'youtube');

  const rows = (await admin('/lobby')).body.signups;
  expect(rows).toEqual([
    expect.objectContaining({ platform: 'twitch', nick: 'Kobold91', isNew: true }),
    expect.objectContaining({ platform: 'youtube', nick: 'Kobold', isNew: false }),
  ]);
  expect((await Account.findOne({}))?.url).toBe('https://www.youtube.com/channel/77');

  await say('leave', kobold, 'youtube');
  expect(await list()).toHaveLength(1);
});

it('it should tell open pages only about commands that changed the list', async () => {
  await say('join');
  await change('/start');
  announce.mockClear();
  await say('join');
  expect(announce).toHaveBeenCalledExactlyOnceWith('lobby');
  await say('join');
  expect(announce).toHaveBeenCalledOnce();
  await say('leave');
  expect(announce).toHaveBeenCalledTimes(2);
});
