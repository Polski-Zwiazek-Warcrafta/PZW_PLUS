import { expect, it } from 'vitest';
import {
  defaultSettings,
  finalsMapSchema,
  finalsResultSchema,
  finalsTeamsSchema,
  settingsSchema,
  seasonActionSchema,
  createSeasonSchema,
  raceSchema,
  healthSchema,
  playerInputSchema,
  approvalSchema,
  channelInputSchema,
  linkInputSchema,
  publicLobbySchema,
  publicMatchListSchema,
  publicRankingSchema,
  orderSchema,
  selectionSchema,
  winnerSchema,
  publicTiersSchema,
  signupInputSchema,
  statsSchema,
  statsScopeSchema,
  videoSchema,
  youtubeInputSchema,
} from '../src/index.js';

it('it should reject unknown races and invalid API responses', () => {
  expect(raceSchema.safeParse('Elf').success).toBe(false);
  expect(healthSchema.safeParse({ ready: 1 }).success).toBe(false);
});

it('it should normalize names and default the qualification rules', () => {
  expect(createSeasonSchema.parse({ name: ' Liga ' })).toEqual({
    name: 'Liga',
    finalists: 15,
    minimumGames: 40,
  });
  expect(
    createSeasonSchema.safeParse({ name: 'Test', finalists: 6, minimumGames: 0 }).success,
  ).toBe(true);
});

it.each([
  { name: ' ' },
  { finalists: 3 },
  { finalists: 7 },
  { minimumGames: -1 },
  { minimumGames: 1.5 },
  { phase: 'closed' },
  { mapIds: ['a'.repeat(24)] },
  { mapIds: Array(2).fill('a'.repeat(24)) },
])('it should reject invalid season options %j', (options) => {
  expect(createSeasonSchema.safeParse({ name: 'Liga', ...options }).success).toBe(false);
});

it('it should reject duplicate and out-of-order thresholds, invalid links and graphics', () => {
  const r = defaultSettings.ranks[0]!;
  expect(settingsSchema.parse(defaultSettings)).toEqual(defaultSettings);
  for (const patch of [
    { ranks: [r, r] },
    { ranks: [...defaultSettings.ranks].reverse() },
    { ranks: [{ ...r, image: 'data:image/svg+xml;base64,abc' }] },
    { bonus: 2.4 },
    { links: { ...defaultSettings.links, Twitch: 'javascript:test' } },
  ]) {
    expect(settingsSchema.safeParse({ ...defaultSettings, ...patch }).success).toBe(false);
  }
});

it('it should close a season only without a hand-written result', () => {
  const result = { team: 'A', players: ['x', 'y', 'z'], losses: 2 };
  expect(seasonActionSchema.safeParse({ action: 'close' }).success).toBe(true);
  expect(seasonActionSchema.safeParse({ action: 'close', result }).success).toBe(false);
});

it('it should require complete final teams with unique names and players', () => {
  const ids = Array.from({ length: 6 }, (_, i) => String(i).repeat(24));
  const teams = [
    { name: ' Wilki ', players: ids.slice(0, 3) },
    { name: 'Koboldy', players: ids.slice(3) },
  ];
  expect(finalsTeamsSchema.parse({ teams }).teams[0]!.name).toBe('Wilki');
  for (const patch of [
    { name: 'wilki' },
    { name: '' },
    { name: 'x'.repeat(41) },
    { players: ids.slice(4) },
    { players: ids.slice(2, 5) },
  ]) {
    const wrong = [teams[0], { ...teams[1], ...patch }];
    expect(finalsTeamsSchema.safeParse({ teams: wrong }).success).toBe(false);
  }
});

it('it should keep later results unless the streamer agrees to drop them', () => {
  expect(finalsResultSchema.parse({ winner: null })).toEqual({ winner: null, discard: false });
  expect(finalsResultSchema.safeParse({ winner: 'C' }).success).toBe(false);
  expect(finalsMapSchema.parse({ map: null })).toEqual({ map: null });
  expect(finalsMapSchema.safeParse({ map: 'Feralas' }).success).toBe(false);
});

it('it should accept map names without requiring a thumbnail and reject unsafe media', async () => {
  const { mapInputSchema } = await import('../src/index.js');
  expect(mapInputSchema.parse({ name: ' Map ', image: null }).name).toBe('Map');
  for (const image of [
    'javascript:x',
    'data:image/svg+xml;base64,abcd',
    'data:image/jpeg;base64,/9j/' + 'a'.repeat(950000),
  ]) {
    expect(mapInputSchema.safeParse({ name: 'Map', image }).success).toBe(false);
  }
});

it('it should start with the thirteen ranks from the league spreadsheet', () => {
  expect(defaultSettings.ranks.map((r) => [r.short, r.threshold])).toEqual([
    ['PL+', 2000],
    ['PL', 1800],
    ['BM+', 1700],
    ['BM', 1600],
    ['RF+', 1500],
    ['RF', 1400],
    ['SR+', 1300],
    ['SR', 1200],
    ['PE+', 1100],
    ['PE', 1000],
    ['KB+', 850],
    ['KB', 700],
    ['MU', 0],
  ]);
});

const player = { nick: ' Kobold91 ', race: 'Orki', mmr: 1000, deviation: 80 };

it('it should trim player names and accept the minimum deviation', () => {
  expect(playerInputSchema.parse(player)).toEqual({ ...player, nick: 'Kobold91' });
});

it.each([
  { nick: ' ' },
  { nick: 'a'.repeat(61) },
  { race: 'Elf' },
  { mmr: -1 },
  { mmr: '1000' },
  { deviation: 79 },
  { deviation: 1001 },
  { points: 5 },
])('it should reject an invalid player profile %j', (patch) => {
  expect(playerInputSchema.safeParse({ ...player, ...patch }).success).toBe(false);
});

it('it should accept either an existing or a new player for a manual signup', () => {
  const playerId = 'a'.repeat(24);
  expect(signupInputSchema.safeParse({ playerId }).success).toBe(true);
  expect(signupInputSchema.safeParse({ player }).success).toBe(true);
  for (const input of [{}, { playerId: 'x' }, { playerId, player }]) {
    expect(signupInputSchema.safeParse(input).success).toBe(false);
  }
});

it('it should strip ratings and account links from the public lobby', () => {
  const signup = {
    id: 'a'.repeat(24),
    nick: 'Kobold91',
    platform: 'twitch',
    isNew: false,
    lobby: 1,
    games: 0,
    winRatio: null,
  };
  const rated = { nick: 'Kobold91', race: 'Orki', rank: 'BM' };
  const card = {
    id: 'b'.repeat(24),
    number: 1,
    round: 1,
    paused: false,
    map: null,
    balance: { level: 'even', side: null },
    teamA: [rated],
    teamB: [],
  };
  const lobby = { season: null, round: { sequence: 1, open: true, map: null } };
  expect(
    publicLobbySchema.parse({
      ...lobby,
      signups: [{ ...signup, link: 'twitch.tv/kobold91', player }],
      lobbies: [
        { ...card, points: { A: 3, B: 4, loss: -1 }, teamA: [{ ...rated, id: signup.id, mmr: 1 }] },
      ],
      editor: {},
    }),
  ).toEqual({ ...lobby, signups: [signup], lobbies: [card] });
});

it('it should strip thresholds and ratings from the public tier list', () => {
  const person = { id: 'a'.repeat(24), nick: 'Wiking', race: 'Orki' };
  const tier = { name: 'Peon', short: 'PE' };
  expect(
    publicTiersSchema.parse({
      season: null,
      tiers: [{ ...tier, threshold: 1000, players: [{ ...person, mmr: 1050 }] }],
    }),
  ).toEqual({ season: null, tiers: [{ ...tier, players: [person] }] });
});

it('it should strip ratings from the public ranking and limit the form', () => {
  const row = {
    id: null,
    nick: 'Wiking',
    race: 'Orki',
    place: 1,
    rank: 'BM',
    points: 3,
    wins: 1,
    losses: 0,
    form: [true],
    kind: 'PKT',
  };
  const ranking = { season: 'Sezon 01', finalists: 15, ranks: ['BM'] };
  expect(
    publicRankingSchema.parse({ ...ranking, rows: [{ ...row, mmr: 1500, deviation: 90 }] }),
  ).toEqual({ ...ranking, rows: [row] });
  const form = Array(11).fill(true);
  expect(publicRankingSchema.safeParse({ ...ranking, rows: [{ ...row, form }] }).success).toBe(
    false,
  );
});

it.each([
  ['KroLu', 'krolu'],
  [' @krolu ', 'krolu'],
  ['https://www.twitch.tv/KroLu?x=1', 'krolu'],
  ['twitch.tv/krolu/videos', 'krolu'],
])('it should read the channel name from %j', (channel, expected) => {
  expect(channelInputSchema.parse({ channel })).toEqual({ channel: expected });
});

it.each(['', 'ab', 'a b', 'https://youtube.com/krolu', 'x'.repeat(26)])(
  'it should reject the channel %j',
  (channel) => {
    expect(channelInputSchema.safeParse({ channel }).success).toBe(false);
  },
);

it('it should accept only complete lobby decisions', () => {
  const playerId = 'a'.repeat(24);
  expect(selectionSchema.safeParse({ playerId, selected: true }).success).toBe(true);
  expect(selectionSchema.safeParse({ playerId, selected: true, side: 'A' }).success).toBe(false);
  expect(approvalSchema.safeParse({}).success).toBe(false);
  expect(winnerSchema.safeParse({ winner: 'B' }).success).toBe(true);
  expect(winnerSchema.safeParse({ winner: 'C' }).success).toBe(false);
});

it('it should link a signup only to a valid player', () => {
  const playerId = 'a'.repeat(24);
  expect(linkInputSchema.parse({ playerId })).toEqual({ playerId });
  expect(linkInputSchema.safeParse({ playerId: 'x' }).success).toBe(false);
  expect(linkInputSchema.safeParse({ playerId, nick: 'x' }).success).toBe(false);
});

it('it should strip ratings and editing details from the public match history', () => {
  const rating = { mmr: 1500, deviation: 90 };
  const player = { nick: 'Wiking', race: 'Orki', side: 'A', points: 3 };
  const match = {
    id: 'a'.repeat(24),
    number: 1,
    lobby: 2,
    map: 'Feralas',
    date: '2026-12-31T12:00:00.000Z',
    winner: 'A',
  };
  const players = [{ ...player, before: rating, after: rating }];
  const list = { season: 'Sezon 01', editable: true, matches: [{ ...match, round: 3, players }] };
  expect(publicMatchListSchema.parse(list)).toEqual({
    season: 'Sezon 01',
    matches: [{ ...match, players: [player] }],
  });
});

it('it should accept only a real YouTube video id', () => {
  const video = { id: 't-RDXl4Yxvg', title: 'Film', date: '2026-12-31T13:20:48+00:00' };
  expect(videoSchema.safeParse(video).success).toBe(true);
  expect(videoSchema.safeParse({ ...video, id: '"><script>' }).success).toBe(false);
  expect(videoSchema.safeParse({ ...video, id: '' }).success).toBe(false);
});

it('it should strip hidden values from statistics and limit the scope', () => {
  const race = { race: 'Orki', players: 1, winRatio: 50 };
  const stats = {
    season: null,
    players: 1,
    matches: 2,
    top: 15,
    everyone: [race],
    best: [],
    maps: [{ name: 'Feralas', matches: 2 }],
    ranks: [{ name: 'Peon', short: 'PE', players: 1 }],
  };
  const leaking = { ...stats, ranks: [{ ...stats.ranks[0], threshold: 1000 }], mmr: 1500 };
  expect(statsSchema.parse(leaking)).toEqual(stats);
  expect(statsSchema.safeParse({ ...stats, everyone: [{ ...race, winRatio: 101 }] }).success).toBe(
    false,
  );
  expect(statsScopeSchema.safeParse('season').success).toBe(true);
  expect(statsScopeSchema.safeParse('x').success).toBe(false);
});

it.each([
  ['@KroLuYT', '@kroluyt'],
  ['KroLuYT', '@kroluyt'],
  ['https://www.youtube.com/@KroLuYT/live?x=1', '@kroluyt'],
  ['youtube.com/channel/UCOQpO_rBsXTcjgBQCQGfyrg', 'UCOQpO_rBsXTcjgBQCQGfyrg'],
  ['@Żółw.1', '@żółw.1'],
])('it should read the YouTube channel %s', (channel, expected) => {
  expect(youtubeInputSchema.parse({ channel }).channel).toBe(expected);
});

it.each(['', '@ab', 'two words', 'https://www.twitch.tv/krolu', '@' + 'a'.repeat(31)])(
  'it should reject the YouTube channel %j',
  (channel) => {
    expect(youtubeInputSchema.safeParse({ channel }).success).toBe(false);
  },
);

it('it should accept sides only for six different players or none', () => {
  const ids = [...'abcdef'].map((letter) => letter.repeat(24));
  expect(orderSchema.safeParse({ order: ids }).success).toBe(true);
  expect(orderSchema.safeParse({ order: null }).success).toBe(true);
  for (const order of [
    ids.slice(1),
    [...ids.slice(1), ids[1]],
    [...ids.slice(1), 'x'],
    undefined,
  ]) {
    expect(orderSchema.safeParse({ order }).success).toBe(false);
  }
});
