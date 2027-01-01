import { beforeEach, expect, it } from 'vitest';
import type { SquadEditor } from '@pzw/shared';
import { Lobby, Reservation, Round, Signup } from '../../../src/modules/league/models.js';
import { Player } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason, signUp, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, change, visit } = useApi();
let players: Awaited<ReturnType<typeof createPlayers>>;
let round: { _id: import('mongoose').Types.ObjectId };

beforeEach(async () => {
  clearMemory();
  const season = await createSeason();
  round = await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
  players = await createPlayers(13);
  await signUp(round._id, players);
});

async function open() {
  return (await change('/lobbies')).editor!;
}

function pick(editor: SquadEditor, index: number, selected = true) {
  const body = { playerId: players[index]!.id, selected };
  return admin('/lobby/lobbies/' + editor.id + '/selection', 'PUT', body);
}

async function build(first = 0) {
  const editor = await open();
  for (let i = first; i < first + 6; i++) await pick(editor, i);
  return change('/lobbies/' + editor.id + '/approve', 'POST', { accept: false });
}

it('it should show filled seats without a rating until the sixth player is selected', async () => {
  const editor = await open();
  expect(editor).toMatchObject({ number: 1, round: 1, isNew: true, balance: null, map: null });
  for (let i = 0; i < 5; i++) await pick(editor, i);
  const five = (await admin('/lobby')).body.editor as SquadEditor;
  expect([five.teamA.length, five.teamB.length, five.balance]).toEqual([3, 2, null]);
  const early = await admin('/lobby/lobbies/' + editor.id + '/approve', 'POST', { accept: true });
  expect([early.status, early.body.error]).toEqual([409, 'incomplete']);
  const six = (await pick(editor, 5)).body.editor as SquadEditor;
  expect(six.balance).toEqual({ level: 'even', side: null });

  expect(six.candidates.filter((row) => row.selected)).toHaveLength(6);

  const seventh = await pick(editor, 6);
  expect([seventh.status, seventh.body.error]).toEqual([409, 'full']);
});

it('it should recalculate the split after replacing one player', async () => {
  await Player.updateOne({ _id: players[5]!._id }, { $set: { mmr: 2300 } });
  const editor = await open();
  for (let i = 0; i < 6; i++) await pick(editor, i);
  const heavy = (await admin('/lobby')).body.editor as SquadEditor;
  expect(heavy.balance?.level).toBe('heavy');
  const five = (await pick(editor, 5, false)).body.editor as SquadEditor;
  expect(five.balance).toBeNull();
  expect(await Reservation.countDocuments({ lobbyId: editor.id })).toBe(5);
  const six = (await pick(editor, 6)).body.editor as SquadEditor;
  expect(six.balance).toEqual({ level: 'even', side: null });
});

it('it should ignore a repeated click and refuse players outside the list', async () => {
  const editor = await open();
  await pick(editor, 0);
  const again = (await pick(editor, 0)).body.editor as SquadEditor;
  expect(again.teamA).toHaveLength(1);
  const [stranger] = await createPlayers(1);
  const body = { playerId: stranger!.id, selected: true };
  const result = await admin('/lobby/lobbies/' + editor.id + '/selection', 'PUT', body);
  expect([result.status, result.body.error]).toEqual([409, 'not_queued']);
  const sides = { ...body, side: 'A' };
  expect((await admin('/lobby/lobbies/' + editor.id + '/selection', 'PUT', sides)).status).toBe(
    400,
  );
});

it('it should block a player reserved by another lobby', async () => {
  const state = await build();
  expect(state.lobbies).toHaveLength(1);
  const editor = await open();
  expect(editor.number).toBe(2);
  expect(editor.candidates[0]).toMatchObject({ nick: 'P1', takenBy: 1, selected: false });
  const result = await pick(editor, 0);
  expect([result.status, result.body.error]).toEqual([409, 'taken']);
});

it('it should publish only approved squads and never their ratings', async () => {
  const editor = await open();
  for (let i = 0; i < 6; i++) await pick(editor, i);
  const draft = (await visit('/lobby')).body;
  expect(draft.lobbies).toEqual([]);
  expect(draft.signups[0].lobby).toBeNull();
  expect(draft).not.toHaveProperty('editor');
  await change('/lobbies/' + editor.id + '/approve', 'POST', { accept: false });
  const { text, body } = await visit('/lobby');
  expect(body.lobbies[0]).toMatchObject({ number: 1, paused: false });
  expect(body.lobbies[0].teamA[0]).toEqual({ nick: 'P1', race: 'Orki', rank: 'RF+' });
  expect(body.signups[0].lobby).toBe(1);
  expect(text).not.toMatch(/mmr|deviation|points|editor/);
});

it('it should pause a one-sided match until the streamer accepts it', async () => {
  await Player.updateOne({ _id: players[0]!._id }, { $set: { mmr: 2500 } });
  const [lobby] = (await build()).lobbies;
  expect(lobby).toMatchObject({ paused: true, balance: { level: 'heavy' } });
  const points = lobby!.balance.side === 'A' ? { A: 3, B: 4 } : { A: 4, B: 3 };
  expect(lobby!.points).toEqual({ ...points, loss: -1 });
  const refused = await admin('/lobby/lobbies/' + lobby!.id + '/result', 'POST', { winner: 'A' });
  expect(refused.status).toBe(409);
  const state = await change('/lobbies/' + lobby!.id + '/accept');
  expect(state.lobbies[0]?.paused).toBe(false);
});

it('it should keep the original squad reserved until a replacement is saved', async () => {
  const [lobby] = (await build()).lobbies;
  const path = '/lobbies/' + lobby!.id + '/edit';
  const editor = (await change(path)).editor!;
  expect(editor).toMatchObject({ isNew: false, number: 1 });
  await pick(editor, 0, false);
  await pick(editor, 7);
  expect(await Reservation.countDocuments({ lobbyId: editor.id })).toBe(7);
  expect((await visit('/lobby')).text).toContain('"P1"');
  const cancelled = await change(path, 'DELETE');
  expect(cancelled.editor).toBeNull();

  expect(cancelled.lobbies[0]?.teamA.map((p) => p.nick)).toEqual(lobby!.teamA.map((p) => p.nick));

  expect(await Reservation.countDocuments({ lobbyId: editor.id })).toBe(6);

  await change(path);
  await pick(editor, 0, false);
  await pick(editor, 7);
  const saved = await change('/lobbies/' + editor.id + '/approve', 'POST', { accept: false });
  const nicks = [...saved.lobbies[0]!.teamA, ...saved.lobbies[0]!.teamB].map((p) => p.nick);
  expect(nicks).toContain('P8');
  expect(nicks).not.toContain('P1');
  expect(await Reservation.findOne({ playerId: players[0]!._id })).toBeNull();
});

it('it should allow one open selection at a time and drop a cancelled draft', async () => {
  const editor = await open();
  await pick(editor, 0);
  const second = await admin('/lobby/lobbies', 'POST');
  expect([second.status, second.body.error]).toEqual([409, 'editing']);
  expect((await admin('/lobby/start', 'POST')).body.error).toBe('editing');
  const state = await change('/lobbies/' + editor.id + '/edit', 'DELETE');
  expect(state.editor).toBeNull();
  expect(await Lobby.countDocuments({})).toBe(0);
  expect(await Reservation.countDocuments({})).toBe(0);
});

it('it should remove a lobby without a result and return its players to the pool', async () => {
  const state = await build();
  await build(6);
  const after = await change('/lobbies/' + state.lobbies[0]!.id, 'DELETE');

  expect(after.lobbies.map((row) => row.number)).toEqual([2]);

  expect(after.signups[0]?.lobby).toBeNull();
  expect((await open()).number).toBe(3);
  expect((await admin('/lobby/lobbies/' + state.lobbies[0]!.id, 'DELETE')).status).toBe(404);
  expect(await Player.countDocuments({ mmr: 1500 })).toBe(13);
});

it('it should keep a squad editable after the signup list was cleared', async () => {
  const [lobby] = (await build()).lobbies;
  await change('/signups', 'DELETE');
  expect(await Signup.countDocuments({})).toBe(0);
  const editor = (await change('/lobbies/' + lobby!.id + '/edit')).editor!;
  expect(editor.candidates).toHaveLength(6);
  await pick(editor, 0, false);
  const back = await pick(editor, 0);
  expect(back.status).toBe(200);
});

it('it should require a closed round and the league phase', async () => {
  await Round.updateOne({ _id: round._id }, { $set: { closedAt: null } });
  expect((await admin('/lobby/lobbies', 'POST')).body.error).toBe('listening');
  await Round.deleteMany({});
  expect((await admin('/lobby/lobbies', 'POST')).body.error).toBe('no_round');
  clearMemory();
  expect((await admin('/lobby/lobbies', 'POST')).body.error).toBe('no_league_season');
});

function arrange(editor: SquadEditor, order: string[] | null) {
  return admin('/lobby/lobbies/' + editor.id + '/order', 'PUT', { order });
}

it('it should rate the sides set by the streamer and save them', async () => {
  // Automatically the two strong players meet on opposite sides.
  for (const i of [0, 1]) {
    await Player.updateOne({ _id: players[i]!._id }, { $set: { mmr: 2300 } });
  }
  const editor = await open();
  for (let i = 0; i < 6; i++) await pick(editor, i);
  const before = (await admin('/lobby')).body.editor as SquadEditor;
  expect([before.balance?.level, before.manual]).toEqual(['even', false]);

  const order = [0, 1, 2, 3, 4, 5].map((i) => players[i]!.id as string);
  const changed = (await arrange(editor, order)).body.editor as SquadEditor;

  expect([...changed.teamA, ...changed.teamB].map((p) => p.id)).toEqual(order);

  expect(changed).toMatchObject({ manual: true, balance: { level: 'heavy', side: 'A' } });

  const saved = await change('/lobbies/' + editor.id + '/approve', 'POST', { accept: true });

  expect(saved.lobbies[0]!.teamA.map((p) => p.id)).toEqual(order.slice(0, 3));

  expect(saved.lobbies[0]).toMatchObject({ paused: false, points: { A: 3, B: 4 } });
  const again = (await change('/lobbies/' + editor.id + '/edit')).editor!;

  expect(again.teamA.map((p) => p.id)).toEqual(order.slice(0, 3));

  expect(again.manual).toBe(true);
});

it('it should return to the automatic split on demand and after another selection', async () => {
  const editor = await open();
  for (let i = 0; i < 6; i++) await pick(editor, i);
  const order = [0, 3, 5, 1, 2, 4].map((i) => players[i]!.id as string);
  const automatic = ((await admin('/lobby')).body.editor as SquadEditor).teamA;
  expect((await arrange(editor, order)).body.editor.manual).toBe(true);
  const restored = (await arrange(editor, null)).body.editor as SquadEditor;
  expect([restored.manual, restored.teamA]).toEqual([false, automatic]);

  await arrange(editor, order);
  await pick(editor, 5, false);
  const back = (await pick(editor, 5)).body.editor as SquadEditor;
  expect([back.manual, back.teamA]).toEqual([false, automatic]);
});

it('it should refuse sides of an incomplete squad or of other players', async () => {
  const editor = await open();
  for (let i = 0; i < 5; i++) await pick(editor, i);
  const ids = players.map((p) => p.id as string);
  expect((await arrange(editor, ids.slice(0, 6))).body.error).toBe('incomplete');
  await pick(editor, 5);
  expect((await arrange(editor, ids.slice(1, 7))).body.error).toBe('stale_lobby');
  expect((await arrange(editor, ids.slice(0, 5))).status).toBe(400);
  expect((await admin('/lobby')).body.editor.manual).toBe(false);
});
