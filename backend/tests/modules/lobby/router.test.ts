import { beforeEach, expect, it, vi } from 'vitest';
import { Account, Change, Round, Signup } from '../../../src/modules/league/models.js';
import { handleCommand } from '../../../src/modules/lobby/chat.js';
import { Player, Season } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason, signUp, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const announce = vi.hoisted(() => vi.fn());

vi.mock('../../../src/live.js', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  announce,
}));

const { admin, change, connection, visit } = useApi();
const input = { nick: 'Kobold91', race: 'Orki', mmr: 1000, deviation: 200 } as const;
let round: InstanceType<typeof Round>;

beforeEach(async () => {
  clearMemory();
  connection.ready = true;
  const season = await createSeason();
  round = await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
});

function chatSignup(data: object = {}) {
  return Signup.create({
    roundId: round._id,
    platform: 'twitch',
    externalId: '77',
    handle: 'kobold91',
    nick: 'Kobold91',
    ...data,
  });
}

it('it should let everyone read the public lobby and protect the administrator view', async () => {
  expect((await visit('/lobby')).body).toEqual({
    season: { name: 'Sezon 01', phase: 'league' },
    round: { sequence: 1, open: false, map: null },
    signups: [],
    lobbies: [],
  });
  expect((await visit('/admin/lobby')).status).toBe(401);
  expect((await visit('/admin/lobby/start', 'POST')).status).toBe(401);
  expect((await visit('/lobby', 'POST')).status).toBe(401);
});

it('it should never publish ratings or account links', async () => {
  const [player] = await createPlayers(1, input);
  await chatSignup({ playerId: player!._id });
  const { text } = await visit('/lobby');
  expect(text).toContain('Kobold91');
  expect(text).not.toMatch(/mmr|deviation|twitch\.tv|"player"/);
  expect((await admin('/lobby')).text).toContain('"mmr":1000');
});

it('it should report an unavailable database', async () => {
  connection.ready = false;
  expect((await visit('/lobby')).status).toBe(503);
  expect((await admin('/lobby/start', 'POST')).status).toBe(503);
});

it('it should start the next round with an empty list and keep the previous one', async () => {
  await chatSignup();
  const state = await change('/start');
  expect(state.round).toEqual({ sequence: 2, open: true, map: null });
  expect(state.signups).toEqual([]);
  expect(await Signup.countDocuments({})).toBe(1);
  await Round.deleteMany({});
  expect((await change('/start')).round?.sequence).toBe(1);
});

it('it should start only one round after a double click', async () => {
  const results = await Promise.all([admin('/lobby/start', 'POST'), admin('/lobby/start', 'POST')]);

  expect(results.map((row) => row.status).sort()).toEqual([200, 409]);

  expect(await Round.countDocuments({})).toBe(2);
});

it('it should refuse signups outside the league phase', async () => {
  await Season.updateOne({}, { $set: { phase: 'finals' } });
  const result = await admin('/lobby/start', 'POST');
  expect([result.status, result.body]).toEqual([409, { error: 'no_league_season' }]);
});

it('it should allow only closing while signups are open', async () => {
  await change('/start');
  const id = 'a'.repeat(24);
  for (const [path, method, body] of [
    ['/lobby/start', 'POST'],
    ['/lobby/signups', 'POST', { player: input }],
    ['/lobby/signups/' + id + '/player', 'PUT', input],
    ['/lobby/signups/' + id, 'DELETE'],
    ['/lobby/signups', 'DELETE'],
    ['/lobby/lobbies', 'POST'],
    ['/lobby/wheel', 'POST'],
    ['/maps/' + id, 'DELETE'],
  ] as const) {
    const result = await admin(path, method, body);
    expect([path, result.status, result.body]).toEqual([path, 409, { error: 'listening' }]);
  }
  expect((await change('/close')).round?.open).toBe(false);
  expect((await admin('/lobby/close', 'POST')).body.error).toBe('not_listening');
});

it('it should add an existing player once and create the first round when needed', async () => {
  await Round.deleteMany({});
  const [player] = await createPlayers(1);
  const body = { playerId: player!.id };
  const state = await change('/signups', 'POST', body);
  expect(state.round).toEqual({ sequence: 1, open: false, map: null });
  expect(state.signups[0]).toMatchObject({ nick: 'P1', platform: 'manual' });
  const again = await admin('/lobby/signups', 'POST', body);
  expect([again.status, again.body]).toEqual([409, { error: 'duplicate' }]);
});

it('it should reject unknown players and invalid manual signups', async () => {
  const unknown = await admin('/lobby/signups', 'POST', { playerId: 'a'.repeat(24) });
  expect(unknown.status).toBe(404);
  expect((await admin('/lobby/signups', 'POST', {})).status).toBe(400);
  const low = { player: { ...input, deviation: 79 } };
  expect((await admin('/lobby/signups', 'POST', low)).status).toBe(400);
  expect(await Player.countDocuments({})).toBe(0);
});

it('it should create a profile together with its manual signup', async () => {
  const state = await change('/signups', 'POST', { player: input });
  expect(state.signups[0]).toMatchObject({ isNew: false, player: input });
});

it('it should create a profile and remember the chat account of a new signup', async () => {
  const signup = await chatSignup();
  const path = '/signups/' + signup.id + '/player';
  const state = await change(path, 'PUT', { ...input, nick: 'Kobold' });
  expect(state.signups[0]).toMatchObject({ nick: 'Kobold', isNew: false });
  const player = (await Player.findOne({}))!;
  expect(await Account.findOne({})).toMatchObject({
    playerId: player._id,
    externalId: '77',
    url: 'https://www.twitch.tv/kobold91',
  });
});

it('it should record rating edits but not a nickname change alone', async () => {
  const [player] = await createPlayers(1, input);
  const signup = await chatSignup({ playerId: player!._id });
  const path = '/signups/' + signup.id + '/player';
  await change(path, 'PUT', { ...input, nick: 'Nowy nick' });
  expect(await Change.countDocuments({})).toBe(0);
  await change(path, 'PUT', { ...input, mmr: 1100, race: 'Ludzie' });
  expect(await Change.findOne({})).toMatchObject({
    kind: 'manual',
    before: { mmr: 1000, race: 'Orki' },
    after: { mmr: 1100, race: 'Ludzie' },
  });
});

it('it should reject edits of missing signups and malformed identifiers', async () => {
  const path = '/lobby/signups/' + 'a'.repeat(24) + '/player';
  expect((await admin(path, 'PUT', input)).status).toBe(404);
  expect((await admin(path, 'PUT', { ...input, race: 'Elf' })).status).toBe(400);
  expect((await admin('/lobby/signups/x/player', 'PUT', input)).status).toBe(400);
  await Round.deleteMany({});
  expect((await admin(path, 'PUT', input)).status).toBe(404);
});

it('it should remove one signup or reset the list without touching profiles', async () => {
  const players = await createPlayers(3);
  const [first] = await signUp(round._id, players);
  expect((await change('/signups/' + first!.id, 'DELETE')).signups).toHaveLength(2);
  expect((await admin('/lobby/signups/' + first!.id, 'DELETE')).status).toBe(404);
  expect((await change('/signups', 'DELETE')).signups).toEqual([]);
  expect(await Player.countDocuments({})).toBe(3);
});

it('it should keep the signup of a player who is already in a lobby', async () => {
  const players = await createPlayers(1);
  const [signup] = await signUp(round._id, players);
  const { editor } = await change('/lobbies');
  const body = { playerId: players[0]!.id, selected: true };
  await change('/lobbies/' + editor!.id + '/selection', 'PUT', body);
  expect((await admin('/lobby/signups/' + signup!.id, 'DELETE')).body.error).toBe('taken');
  expect((await admin('/lobby/signups', 'DELETE')).body.error).toBe('editing');
});

it('it should validate the input of every lobby action', async () => {
  const id = '/lobby/lobbies/' + 'a'.repeat(24);
  expect((await admin(id + '/selection', 'PUT', { playerId: 'x' })).status).toBe(400);
  expect((await admin(id + '/approve', 'POST', {})).status).toBe(400);
  expect((await admin(id + '/result', 'POST', { winner: 'C' })).status).toBe(400);
  expect((await admin(id + '/result', 'POST', { winner: 'A' })).status).toBe(404);
  expect((await admin('/lobby/lobbies/x', 'DELETE')).status).toBe(400);
});

it('it should list players for the manual signup search', async () => {
  await createPlayers(1, input);
  const { body } = await admin('/lobby/players');
  expect(body).toEqual([expect.objectContaining({ nick: 'Kobold91', queued: false })]);
  expect(body[0]).not.toHaveProperty('mmr');
});

it('it should link several chat accounts to one player and recognise all of them', async () => {
  const [player] = await createPlayers(1, input);
  const accounts = [
    { platform: 'twitch', externalId: '1', handle: 'first', nick: 'First' },
    { platform: 'twitch', externalId: '2', handle: 'second', nick: 'Second' },
    { platform: 'youtube', externalId: 'UC3', handle: 'third', nick: 'Third' },
  ];
  for (const account of accounts) {
    await Signup.deleteMany({});
    const signup = await chatSignup(account);
    const body = { playerId: player!.id };
    const state = await change('/signups/' + signup.id + '/link', 'PUT', body);
    expect(state.signups).toEqual([
      expect.objectContaining({ id: signup.id, nick: 'Kobold91', isNew: false }),
    ]);
  }
  const saved = await Account.find({ playerId: player!._id });

  expect(saved.map((row) => row.externalId)).toEqual(['1', '2', 'UC3']);

  expect(await Player.findOne({})).toMatchObject(input);

  await change('/start');
  await handleCommand({
    platform: 'twitch',
    command: 'join',
    userId: '2',
    login: 'second',
    name: 'Second',
  });
  const { signups } = await change('/close');
  expect(signups).toEqual([expect.objectContaining({ nick: 'Kobold91', isNew: false })]);
});

it('it should merge two signups of the same player in one round', async () => {
  const [player] = await createPlayers(1, input);
  const known = await chatSignup({ playerId: player!._id });
  const other = await chatSignup({ externalId: '88', handle: 'other', nick: 'Other' });
  const body = { playerId: player!.id };
  const state = await change('/signups/' + other.id + '/link', 'PUT', body);

  expect(state.signups.map((row) => row.id)).toEqual([known.id]);

  expect(await Account.findOne({ externalId: '88' })).toMatchObject({ playerId: player!._id });
});

it('it should refuse links to unknown or already recognised players', async () => {
  const [player] = await createPlayers(1, input);
  const signup = await chatSignup();
  const path = '/lobby/signups/' + signup.id + '/link';
  const body = { playerId: player!.id };
  expect((await admin(path, 'PUT', {})).status).toBe(400);
  const unknown = await admin(path, 'PUT', { playerId: 'a'.repeat(24) });
  expect([unknown.status, unknown.body.error]).toEqual([404, 'missing_player']);
  const missing = await admin('/lobby/signups/' + 'a'.repeat(24) + '/link', 'PUT', body);
  expect([missing.status, missing.body.error]).toEqual([404, 'missing_signup']);
  await Round.updateOne({}, { $set: { closedAt: null } });
  expect((await admin(path, 'PUT', body)).body.error).toBe('listening');
  expect(await Account.countDocuments({})).toBe(0);
  await Round.updateOne({}, { $set: { closedAt: new Date() } });
  await change('/signups/' + signup.id + '/link', 'PUT', body);
  expect((await admin(path, 'PUT', body)).status).toBe(409);
});

it('it should announce saved changes with their reach, but no reads or refusals', async () => {
  const signup = await chatSignup();
  announce.mockClear();
  await admin('/lobby');
  expect((await admin('/lobby/lobbies/' + 'a'.repeat(24), 'DELETE')).status).toBe(404);
  expect(announce).not.toHaveBeenCalled();
  await change('/signups/' + signup.id + '/player', 'PUT', input);

  await vi.waitFor(() => expect(announce).toHaveBeenCalledExactlyOnceWith('league'));

  await change('/start');

  await vi.waitFor(() => expect(announce).toHaveBeenLastCalledWith('lobby'));
});
