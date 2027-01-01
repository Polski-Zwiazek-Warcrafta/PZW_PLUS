import { beforeEach, expect, it } from 'vitest';
import { handleCommand } from '../../../src/modules/lobby/chat.js';
import { Player } from '../../../src/modules/seasons/router.js';
import { Account, Round, Signup } from '../../../src/modules/league/models.js';
import { createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, connection, visit } = useApi();
const input = { nick: 'Kobold', race: 'Orki', mmr: 1000, deviation: 200 };

beforeEach(() => {
  clearMemory();
  connection.ready = true;
});

it('it should add, edit and describe a player', async () => {
  const [player] = (await admin('/players', 'POST', input)).body;
  expect(player).toMatchObject({ ...input, accounts: [] });
  const edited = await admin('/players/' + player.id, 'PUT', { ...input, mmr: 1100 });
  expect(edited.body[0].mmr).toBe(1100);
  const changes = await admin('/players/' + player.id + '/changes');
  expect(changes.body[0]).toMatchObject({ before: { mmr: 1000 }, after: { mmr: 1100 } });
});

it('it should reject invalid data and unknown players', async () => {
  expect((await admin('/players', 'POST', { ...input, deviation: 79 })).status).toBe(400);
  expect((await admin('/players/' + 'a'.repeat(24), 'PUT', input)).status).toBe(404);
  expect((await admin('/players/x', 'PUT', input)).status).toBe(400);
  expect(await Player.countDocuments({})).toBe(0);
});

it('it should block edits while signups are open', async () => {
  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1 });
  expect((await admin('/players', 'POST', input)).body.error).toBe('listening');
  expect((await admin('/players')).status).toBe(200);
});

it('it should hide players from guests and report an unavailable database', async () => {
  expect((await visit('/admin/players')).status).toBe(401);
  expect((await visit('/players')).status).toBe(404);
  connection.ready = false;
  expect((await admin('/players')).status).toBe(503);
});

it('it should detach a wrongly linked account and treat its next join as new', async () => {
  const [player] = (await admin('/players', 'POST', input)).body;
  const account = await Account.create({
    playerId: player.id,
    platform: 'twitch',
    externalId: '7',
    handle: 'wrong',
    url: 'https://www.twitch.tv/wrong',
  });
  const path = '/players/' + player.id + '/accounts/';
  expect((await visit('/admin' + path + account.id, 'DELETE')).status).toBe(401);
  expect((await admin(path + 'x', 'DELETE')).status).toBe(400);
  expect((await admin(path + 'a'.repeat(24), 'DELETE')).body.error).toBe('missing_account');
  const { status, body } = await admin(path + account.id, 'DELETE');
  expect(status).toBe(200);
  expect(body[0]).toMatchObject({ nick: 'Kobold', accounts: [] });

  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1 });
  await handleCommand({
    platform: 'twitch',
    command: 'join',
    userId: '7',
    login: 'wrong',
    name: 'Wrong',
  });
  expect(await Signup.findOne({ externalId: '7' })).toMatchObject({ nick: 'Wrong' });
  expect((await Signup.findOne({ externalId: '7' }))?.playerId).toBeUndefined();
});

it('it should not detach accounts while signups are open', async () => {
  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1 });
  const path = '/players/' + 'a'.repeat(24) + '/accounts/' + 'b'.repeat(24);
  expect((await admin(path, 'DELETE')).body.error).toBe('listening');
});

it('it should remove a player for good', async () => {
  // The name of a rank would also appear in the tier list.
  const [player] = (await admin('/players', 'POST', { ...input, nick: 'Testowy' })).body;
  expect((await visit('/tiers')).text).toContain('Testowy');
  const path = '/players/' + player.id;
  expect((await visit('/admin' + path, 'DELETE')).status).toBe(401);
  expect((await admin('/players/x', 'DELETE')).status).toBe(400);
  const { status, body } = await admin(path, 'DELETE');
  expect([status, body]).toEqual([200, []]);
  expect((await admin(path, 'DELETE')).body.error).toBe('missing_player');
  expect((await admin(path, 'PUT', input)).status).toBe(404);
  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
  const signup = await admin('/lobby/signups', 'POST', { playerId: player.id });
  expect(signup.body.error).toBe('missing_player');
  expect((await visit('/tiers')).text).not.toContain('Testowy');
});
