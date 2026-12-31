import { beforeEach, expect, it } from 'vitest';
import type { LeagueMatch, Side } from '@pzw/shared';
import { Journal } from '../../../src/db/journal.js';
import { Change, Lobby, Reservation, Round, Signup } from '../../../src/modules/league/models.js';
import { changeWinner, readMatches, recordResult } from '../../../src/modules/matches/state.js';
import { Enrollment, Match, Player, Season } from '../../../src/modules/seasons/router.js';
import { createMaps, createPlayers, createSeason, signUp, useApi } from '../../support/api.js';
import { clearMemory, failWhen } from '../../support/memory.js';

const { admin, change } = useApi();
const actor = '000000000000000000000001';
let players: Awaited<ReturnType<typeof createPlayers>>;

async function prepare() {
  clearMemory();
  const season = await createSeason();
  const round = await Round.create({ seasonId: season._id, sequence: 1, closedAt: new Date() });
  players = await createPlayers(12);
  await signUp(round._id, players);
  await createMaps('Feralas', 'Gnoll Wood');
  await change('/wheel');
}

beforeEach(prepare);

async function build(first = 0) {
  const { id } = (await change('/lobbies')).editor!;
  for (const player of players.slice(first, first + 6)) {
    await change('/lobbies/' + id + '/selection', 'PUT', { playerId: player.id, selected: true });
  }
  await change('/lobbies/' + id + '/approve', 'POST', { accept: true });
  return id;
}

function win(id: string, winner: Side) {
  return admin('/lobby/lobbies/' + id + '/result', 'POST', { winner });
}

// Everything a result may touch, without identifiers and dates.
async function snapshot() {
  const [rows, entries, list] = await Promise.all([
    Player.find().sort({ nick: 1 }),
    Enrollment.find(),
    readMatches(),
  ]);
  const totals = new Map(entries.map((row) => [String(row.playerId), row]));
  return {
    players: rows.map((p) => {
      const { points = 0, wins = 0, losses = 0 } = totals.get(p.id) ?? {};
      return [p.nick, p.mmr, p.deviation, points, wins, losses];
    }),
    matches: list.matches.map((m) => [m.number, m.map, m.winner, m.players]),
  };
}

it('it should save the match, ratings, totals and the used signups together', async () => {
  const id = await build();
  const result = await win(id, 'A');
  expect(result.body.lobbies).toEqual([]);
  expect(result.body.signups).toHaveLength(6);
  const { matches, editable } = await readMatches();
  expect(editable).toBe(true);
  expect(matches[0]).toMatchObject({ number: 1, round: 1, lobby: 1, winner: 'A' });
  const winner = matches[0]!.players.find((p) => p.side === 'A')!;
  expect(winner).toMatchObject({ points: 3, before: { mmr: 1500, deviation: 100 } });
  const player = (await Player.findOne({ nick: winner.nick }))!;
  expect(player.mmr).toBe(winner.after.mmr);
  expect(await Enrollment.findOne({ playerId: player._id })).toMatchObject({ points: 3, wins: 1 });
  expect(await Change.countDocuments({ kind: 'result' })).toBe(6);
  expect(await Reservation.countDocuments({})).toBe(0);
  expect(await Signup.countDocuments({ consumedAt: null })).toBe(6);
  expect((await Lobby.findById(id))?.state).toBe('finished');
});

it('it should count a double click only once', async () => {
  const id = await build();
  const results = await Promise.all([win(id, 'A'), win(id, 'A'), win(id, 'B')]);

  expect(results.map((row) => row.status)).toEqual([200, 404, 404]);

  expect(await Match.countDocuments({})).toBe(1);

  expect((await Enrollment.find()).every((row) => row.wins + row.losses === 1)).toBe(true);
});

it('it should finish an interrupted result exactly once', async () => {
  const id = await build();

  failWhen((name, operation) => name === 'enrollments' && operation === 'bulkWrite');

  expect((await win(id, 'A')).status).toBe(500);
  expect(await Journal.countDocuments({})).toBe(1);
  failWhen(undefined);
  expect((await win(id, 'A')).status).toBe(404);
  expect(await Match.countDocuments({})).toBe(1);

  expect((await Enrollment.find()).every((row) => row.wins + row.losses === 1)).toBe(true);
});

it('it should equal a direct win of B after undoing A and choosing B', async () => {
  const wrong = await build();
  await win(wrong, 'A');
  const { id } = (await readMatches()).matches[0]!;
  const undone = await admin('/matches/' + id + '/winner', 'DELETE');
  expect(undone.body.matches[0]).toMatchObject({ winner: null, map: expect.any(String) });

  expect((await snapshot()).players.every((row) => row[1] === 1500 && row[4] === 0)).toBe(true);

  expect(await Enrollment.countDocuments({})).toBe(0);
  await admin('/matches/' + id + '/winner', 'PUT', { winner: 'B' });
  const corrected = await snapshot();
  expect(corrected.matches).toHaveLength(1);
  expect(await Change.countDocuments({ kind: 'undo' })).toBe(6);

  await prepare();
  await win(await build(), 'B');
  const direct = await snapshot();

  // Player identifiers differ between both runs, so the split of equal players may differ too.
  const summary = (rows: unknown[][]) => rows.map((row) => row.slice(1)).sort();

  expect(summary(corrected.players)).toEqual(summary(direct.players));
});

it('it should correct one of two parallel lobbies without touching the other', async () => {
  const [first, second] = [await build(), await build(6)];
  await win(first, 'A');
  await win(second, 'B');
  const [other, target] = (await readMatches()).matches;
  await admin('/matches/' + target!.id + '/winner', 'DELETE');
  await admin('/matches/' + target!.id + '/winner', 'PUT', { winner: 'B' });
  const after = (await readMatches()).matches;
  expect(after[0]).toEqual(other);
  expect(after[1]?.winner).toBe('B');

  expect((await Enrollment.find()).every((row) => row.wins + row.losses === 1)).toBe(true);
});

it('it should recalculate later matches and keep later manual ratings', async () => {
  await win(await build(), 'A');
  const season = (await Season.findOne({}))!;
  const round = await Round.create({ seasonId: season._id, sequence: 2, closedAt: new Date() });
  await signUp(round._id, players.slice(0, 6));
  await change('/wheel');
  const [edited] = players;
  const values = { nick: 'P1', race: 'Orki', mmr: 1550, deviation: 120 };
  await admin('/players/' + edited!.id, 'PUT', values);
  await win(await build(), 'A');
  const [later, target] = (await readMatches()).matches as [LeagueMatch, LeagueMatch];
  await admin('/matches/' + target.id + '/winner', 'DELETE');
  const [replayed] = (await readMatches()).matches;

  const own = (match: LeagueMatch, nick: string) => match.players.find((p) => p.nick === nick)!;

  expect(own(replayed!, 'P1').before).toEqual({ mmr: 1550, deviation: 120 });
  expect(own(replayed!, 'P2').before).toEqual({ mmr: 1500, deviation: 100 });
  expect(own(later, 'P2').before.mmr).not.toBe(1500);
  const player = (await Player.findOne({ nick: 'P2' }))!;
  expect(player.mmr).toBe(own(replayed!, 'P2').after.mmr);

  expect((await Enrollment.find()).every((row) => row.wins + row.losses === 1)).toBe(true);
});

it('it should use the points that were valid when the match was played', async () => {
  await win(await build(), 'A');
  const settings = (await admin('/settings')).body;
  await admin('/settings', 'POST', { ...settings, win: 10 });
  const { id } = (await readMatches()).matches[0]!;
  await changeWinner(id, null, actor);
  await changeWinner(id, 'A', actor);
  const [match] = (await readMatches()).matches;

  expect(match?.players.find((p) => p.side === 'A')?.points).toBe(3);
});

it('it should refuse a result without a map, during edits or after the league', async () => {
  const id = await build();
  await Round.updateOne({}, { $unset: { map: 1 } });
  expect((await win(id, 'A')).body.error).toBe('missing_map');
  await change('/wheel');
  await change('/lobbies/' + id + '/edit');
  expect((await win(id, 'A')).body.error).toBe('editing');
  await change('/lobbies/' + id + '/edit', 'DELETE');
  await Season.updateOne({}, { $set: { phase: 'finals' } });
  await expect(recordResult(id, 'A', actor)).rejects.toThrow('no_league_season');
  expect(await Match.countDocuments({})).toBe(0);
});

it('it should describe an application without a season', async () => {
  clearMemory();
  expect(await readMatches()).toEqual({ season: null, editable: false, matches: [] });
});

it('it should remove a match with its points and ratings', async () => {
  await win(await build(), 'A');
  const { id } = (await readMatches()).matches[0]!;
  const removed = await admin('/matches/' + id, 'DELETE');
  expect(removed.body.matches).toEqual([]);
  expect(await Match.countDocuments({})).toBe(0);
  expect(await Enrollment.countDocuments({})).toBe(0);

  expect((await Player.find()).every((p) => p.mmr === 1500 && p.deviation === 100)).toBe(true);

  const again = await admin('/matches/' + id, 'DELETE');
  expect([again.status, again.body.error]).toEqual([404, 'missing_match']);
  expect(await Journal.countDocuments({})).toBe(0);
});

it('it should recalculate later matches after removing an earlier one', async () => {
  await win(await build(), 'A');
  const season = (await Season.findOne({}))!;
  const round = await Round.create({ seasonId: season._id, sequence: 2, closedAt: new Date() });
  await signUp(round._id, players.slice(0, 6));
  await change('/wheel');
  await win(await build(), 'A');
  const target = (await readMatches()).matches[1]!;
  await admin('/matches/' + target.id, 'DELETE');
  const { matches } = await readMatches();

  expect(matches.map((match) => match.number)).toEqual([2]);

  for (const row of matches[0]!.players) {
    expect(row.before).toEqual({ mmr: 1500, deviation: 100 });
    expect((await Player.findOne({ nick: row.nick }))!.mmr).toBe(row.after.mmr);
  }

  expect((await Enrollment.find()).every((row) => row.wins + row.losses === 1)).toBe(true);
});

it('it should remove a match without a result and leave others untouched', async () => {
  const [first, second] = [await build(), await build(6)];
  await win(first, 'A');
  await win(second, 'B');
  const [other, target] = (await readMatches()).matches;
  await admin('/matches/' + target!.id + '/winner', 'DELETE');
  const before = await snapshot();
  await admin('/matches/' + target!.id, 'DELETE');
  const after = await snapshot();
  expect(after.players).toEqual(before.players);
  expect((await readMatches()).matches).toEqual([other]);
});

it('it should keep matches of a closed league', async () => {
  await win(await build(), 'A');
  const { id } = (await readMatches()).matches[0]!;
  await Season.updateOne({}, { $set: { phase: 'finals' } });
  expect((await admin('/matches/' + id, 'DELETE')).body.error).toBe('no_league_season');
  expect(await Match.countDocuments({})).toBe(1);
});

it('it should give the bonus only to the weaker team and repair an older wrong bonus', async () => {
  await Player.updateOne({ _id: players[0]!._id }, { $set: { mmr: 2500 } });
  const lobbyId = await build();
  const favourite = (await Lobby.findById(lobbyId))!.teamA.some((id) => id.equals(players[0]!._id))
    ? 'A'
    : 'B';
  const weaker = favourite === 'A' ? 'B' : 'A';
  await win(lobbyId, favourite);

  const points = async () => {
    const [match] = (await readMatches()).matches;
    const rows = match!.players.filter((p) => p.side === match!.winner);
    return rows.map((p) => p.points);
  };

  expect(await points()).toEqual([3, 3, 3]);

  // A result saved under the previous rule, which rewarded favourites too.
  const saved = (await Match.findOne({}))!;

  saved.set(
    'players',
    saved.toObject().players.map((p) => ({ ...p, points: p.side === favourite ? 4 : -1 })),
  );

  await saved.save();
  await Enrollment.updateMany({ wins: 1 }, { $set: { points: 4 } });
  await changeWinner(saved.id, null, actor);
  expect(await Enrollment.countDocuments({})).toBe(0);
  await changeWinner(saved.id, favourite, actor);
  expect(await points()).toEqual([3, 3, 3]);

  expect((await Enrollment.find({ wins: 1 })).map((row) => row.points)).toEqual([3, 3, 3]);

  await changeWinner(saved.id, null, actor);
  await changeWinner(saved.id, weaker, actor);
  expect(await points()).toEqual([4, 4, 4]);
});
