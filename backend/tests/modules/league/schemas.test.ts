import { createConnection, Types } from 'mongoose';
import { expect, it, vi } from 'vitest';
import {
  changeSchema,
  enrollmentSchema,
  lobbySchema,
  mapSchema,
  roundSchema,
  signupSchema,
  seasonSchema,
  matchSchema,
  playerSchema,
  accountSchema,
  reservationSchema,
  tournamentSchema,
} from '../../../src/modules/league/schemas.js';
const db = createConnection();
const Season = db.model('Season', seasonSchema);
const Player = db.model('Player', playerSchema);
const Match = db.model('Match', matchSchema);

it('it should default to fifteen finalists and forty games and reject incomplete teams', async () => {
  const season = new Season({ name: 'Liga', phase: 'league' });
  await season.validate();
  expect([season.finalists, season.minimumGames]).toEqual([15, 40]);
  season.finalists = 14;
  await expect(season.validate()).rejects.toThrow('finalists');
  expect(seasonSchema.indexes()).toContainEqual([
    { activeSlot: 1 },
    expect.objectContaining({
      unique: true,
      partialFilterExpression: { phase: { $in: ['league', 'finals'] } },
    }),
  ]);
});

it('it should keep a single rating on the player across race changes', async () => {
  const player = new Player({ nick: 'Test', race: 'Orki', mmr: 1450, deviation: 80 });
  player.race = 'Ludzie';
  await player.validate();
  expect(player.mmr).toBe(1450);
  player.deviation = 79;
  await expect(player.validate()).rejects.toThrow('deviation');
});

it('it should declare unique external identities and player reservations', () => {
  expect(accountSchema.indexes()).toContainEqual([
    { platform: 1, externalId: 1 },
    expect.objectContaining({ unique: true }),
  ]);
  expect(reservationSchema.indexes()).toContainEqual([
    { playerId: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});

it('it should require two teams of three distinct players for a league result', async () => {
  const rating = { mmr: 1500, deviation: 100 };
  const match = new Match({
    seasonId: new Types.ObjectId(),
    lobbyId: new Types.ObjectId(),
    number: 1,
    order: 1,
    round: 1,
    lobbyNumber: 1,
    playedAt: new Date(),
    map: { mapId: new Types.ObjectId(), name: 'Map', image: 'map.png' },
    rules: { version: '1', win: 3, bonus: 4, loss: -1 },
    winner: 'A',
    players: Array.from({ length: 6 }, (_, i) => ({
      playerId: new Types.ObjectId(),
      race: 'Random',
      side: i < 3 ? 'A' : 'B',
      points: i < 3 ? 3 : -1,
      before: rating,
      after: rating,
    })),
  });
  await match.validate();
  const { Revision } = await import('../../../src/modules/settings/router.js');
  const read = vi
    .spyOn(Revision, 'findOne')
    .mockReturnValue({ sort: vi.fn().mockResolvedValue(null) } as never);
  try {
    const fresh = new Match({ ...match.toObject(), rules: undefined });
    await fresh.validate();
    expect(fresh.toObject().rules).toEqual({ version: '0', win: 3, bonus: 4, loss: -1 });
    await fresh.validate();
    expect(read).toHaveBeenCalledOnce();
  } finally {
    read.mockRestore();
  }
  match.players[0]!.side = 'B';
  await expect(match.validate()).rejects.toThrow('players');
  match.players[0]!.side = 'A';
  match.players[0]!.playerId = match.players[1]!.playerId;
  await expect(match.validate()).rejects.toThrow('players');
});

const Entry = db.model('Enrollment', enrollmentSchema);
const MapRecord = db.model('Map', mapSchema);
const Round = db.model('Round', roundSchema);
const Signup = db.model('Signup', signupSchema);
const Lobby = db.model('Lobby', lobbySchema);
const Change = db.model('Change', changeSchema);
const seasonId = new Types.ObjectId();
const playerId = new Types.ObjectId();

it('it should start each enrollment at zero without copying the player rating', async () => {
  const entry = new Entry({ seasonId, playerId });
  await entry.validate();
  expect(entry.toObject()).toMatchObject({ points: 0, wins: 0, losses: 0 });
  expect(entry.toObject()).not.toHaveProperty('mmr');
  expect(enrollmentSchema.indexes()).toContainEqual([
    { seasonId: 1, playerId: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});

it('it should keep a round map snapshot independent of the catalog', async () => {
  const map = new MapRecord({ name: 'Gnoll Wood', image: 'map.png' });
  await map.validate();
  const round = new Round({
    seasonId,
    sequence: 1,
    map: { mapId: map._id, name: map.name, image: map.image },
  });
  map.name = 'Renamed';
  await round.validate();
  expect(round.map?.name).toBe('Gnoll Wood');
  await expect(new MapRecord({ name: 'No thumbnail' }).validate()).resolves.toBeUndefined();
});

it('it should accept an unlinked chat signup and reject unsupported platforms', async () => {
  const signup = new Signup({
    roundId: new Types.ObjectId(),
    nick: 'Test',
    platform: 'youtube',
    externalId: 'abc',
  });
  await signup.validate();
  expect(signup.playerId).toBeUndefined();
  signup.set('platform', 'other');
  await expect(signup.validate()).rejects.toThrow('platform');
});

it('it should distinguish draft selections from the confirmed teams', async () => {
  const lobby = new Lobby({
    roundId: new Types.ObjectId(),
    number: 1,
    state: 'draft',
    selected: [playerId],
  });
  await lobby.validate();
  expect(lobby.selected).toHaveLength(1);
  expect(lobby.teamA).toHaveLength(0);
  expect(lobby.teamB).toHaveLength(0);
  lobby.set('state', 'unknown');
  await expect(lobby.validate()).rejects.toThrow('state');
});

it('it should validate both sides of a manual rating change', async () => {
  const before = { mmr: 1500, deviation: 100, race: 'Orki' };
  const change = new Change({
    playerId,
    actorId: new Types.ObjectId(),
    sequence: 1,
    order: 1,
    kind: 'manual',
    before,
    after: { ...before, mmr: 1550 },
  });
  await change.validate();
  expect(change.before?.mmr).toBe(1500);
  change.set('after.deviation', 70);
  await expect(change.validate()).rejects.toThrow('deviation');
});

it('it should lock qualification settings on a persisted season', () => {
  const season = Season.hydrate({
    name: 'Winter',
    phase: 'league',
    minimumGames: 40,
    finalists: 15,
  });
  season.finalists = 12;
  season.minimumGames = 20;
  expect([season.finalists, season.minimumGames]).toEqual([15, 40]);
});

it('it should isolate season totals and never store a rating in an enrollment', () => {
  const Entry = db.model('Enrollment', enrollmentSchema);
  const playerId = new Types.ObjectId();
  const previous = new Entry({ seasonId: new Types.ObjectId(), playerId, wins: 120, points: 360 });
  const next = new Entry({ seasonId: new Types.ObjectId(), playerId });
  expect(previous.wins).toBe(120);
  expect([next.wins, next.losses, next.points]).toEqual([0, 0, 0]);
  expect(next.toObject()).not.toHaveProperty('mmr');
});

it('it should keep one tournament per season with known winners only', async () => {
  const Tournament = db.model('Tournament', tournamentSchema);
  const seasonId = new Tournament()._id;
  const matches = [{ a: 0, b: 1, winner: 'A' }];
  const row = new Tournament({ seasonId, rounds: [{ teams: [0, 1], slots: 2, matches }] });
  await expect(row.validate()).resolves.toBeUndefined();
  row.rounds[0]!.matches[0]!.set('winner', 'C');
  await expect(row.validate()).rejects.toThrow();
  expect(tournamentSchema.indexes()).toContainEqual([
    { seasonId: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});
