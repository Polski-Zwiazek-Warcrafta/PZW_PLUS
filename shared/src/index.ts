import { z } from 'zod';
export const healthSchema = z.object({ ready: z.boolean() });
export const raceSchema = z.enum(['Ludzie', 'Orki', 'Nocne elfy', 'Nieumarli', 'Random']);

export const credentialsSchema = z
  .object({ login: z.string().min(1).max(256), password: z.string().min(1).max(4096) })
  .strict();
export type Credentials = z.infer<typeof credentialsSchema>;
export const sessionSchema = z.object({
  token: z.string().min(1),
  expiresAt: z.number().int(),
  role: z.literal('superadmin'),
});
export type Session = z.infer<typeof sessionSchema>;
export const publicPlayerSchema = z.object({ nick: z.string(), race: raceSchema });
export const createSeasonSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Podaj nazwę sezonu.')
      .max(100, 'Nazwa może mieć do 100 znaków.'),
    finalists: z.number().int().min(6).multipleOf(3).default(15),
    minimumGames: z.number().int().min(0).default(40),
  })
  .strict();
export type CreateSeason = z.infer<typeof createSeasonSchema>;
export const activeSeasonSchema = createSeasonSchema.extend({
  id: z.string(),
  phase: z.enum(['league', 'finals']),
});
export const publicSeasonSchema = z.object({ name: z.string() }).nullable();
const resultSchema = z
  .object({
    team: z.string().trim().min(1).max(80),
    players: z.array(z.string().trim().min(1).max(60)).length(3),
    losses: z.number().int().min(0).max(2),
  })
  .strict();
export const seasonActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('finals') }).strict(),
  z.object({ action: z.literal('close') }).strict(),
  z.object({ action: z.literal('delete'), name: z.string().min(1).max(100) }).strict(),
]);
export type SeasonAction = z.infer<typeof seasonActionSchema>;
export const successSchema = z.object({ ok: z.literal(true) });
export const archiveSchema = z.array(
  z.object({
    id: z.string(),
    name: z.string(),
    result: resultSchema.optional(),
    minimumGames: z.number(),
    ranking: z.array(
      z.object({
        place: z.number(),
        nick: z.string(),
        race: raceSchema,
        rank: z.string(),
        points: z.number(),
        wins: z.number(),
        losses: z.number(),
      }),
    ),
  }),
);
export type Archive = z.infer<typeof archiveSchema>;
export const seasonPanelSchema = z.object({
  players: z.number().int().nonnegative().default(0),
  matches: z.number().int().nonnegative().default(0),
  closed: z
    .array(z.object({ id: z.string(), name: z.string(), result: resultSchema.optional() }))
    .default([]),
  active: activeSeasonSchema.nullable(),
});
export type SeasonPanel = z.infer<typeof seasonPanelSchema>;

const rankSchema = z
  .object({
    name: z.string().trim().min(1).max(40),
    short: z.string().trim().min(1).max(8),
    threshold: z.number().int(),
    image: z
      .string()
      .max(90000)
      .regex(/^data:image\/(png;base64,iVBORw0KGgo|jpeg;base64,\/9j\/)[A-Za-z0-9+/]+=*$/)
      .optional(),
  })
  .strict();
export type Rank = z.infer<typeof rankSchema>;

export const settingsSchema = z
  .object({
    version: z.number().int().nonnegative(),
    win: z.number().int(),
    bonus: z.number().int(),
    loss: z.number().int(),
    ranks: z.array(rankSchema).min(1).max(64),
    links: z
      .object({
        Twitch: z.string(),
        YouTube: z.string(),
        Discord: z.string(),
        Liquipedia: z.string(),
      })
      .strict()
      .refine(
        (links) =>
          Object.values(links).every(
            (v) => !v || (v.length < 500 && /^https?:\/\//i.test(v) && URL.canParse(v)),
          ),
        'Podaj pełny adres z https://.',
      ),
  })
  .strict()
  .refine(
    (s) => s.ranks.every((r, i) => i === 0 || s.ranks[i - 1]!.threshold > r.threshold),
    'Progi MMR muszą być różne i ułożone malejąco.',
  )
  .refine(
    (s) =>
      new Set(s.ranks.map((r) => r.short.toLowerCase())).size === s.ranks.length &&
      new Set(s.ranks.map((r) => r.name.toLowerCase())).size === s.ranks.length,
    'Nazwy i skróty rang muszą być unikalne.',
  );
export type Settings = z.infer<typeof settingsSchema>;

export const defaultSettings: Settings = {
  version: 0,
  win: 3,
  bonus: 4,
  loss: -1,
  links: { Twitch: '', YouTube: '', Discord: '', Liquipedia: '' },
  ranks: [
    { name: 'PL+', short: 'PL+', threshold: 2000 },
    { name: 'PL', short: 'PL', threshold: 1800 },
    { name: 'Blademaster+', short: 'BM+', threshold: 1700 },
    { name: 'Blademaster', short: 'BM', threshold: 1600 },
    { name: 'Rifleman+', short: 'RF+', threshold: 1500 },
    { name: 'Rifleman', short: 'RF', threshold: 1400 },
    { name: 'Sorceress+', short: 'SR+', threshold: 1300 },
    { name: 'Sorceress', short: 'SR', threshold: 1200 },
    { name: 'Peon+', short: 'PE+', threshold: 1100 },
    { name: 'Peon', short: 'PE', threshold: 1000 },
    { name: 'Kobold+', short: 'KB+', threshold: 850 },
    { name: 'Kobold', short: 'KB', threshold: 700 },
    { name: 'MU', short: 'MU', threshold: 0 },
  ],
};

export const mapInputSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    image: z
      .string()
      .max(950000)
      .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/)
      .nullable(),
  })
  .strict();
export const leagueMapSchema = mapInputSchema.extend({ id: z.string().regex(/^[a-f0-9]{24}$/) });
export type MapInput = z.infer<typeof mapInputSchema>;
export type LeagueMap = z.infer<typeof leagueMapSchema>;

// PZW rating limits: the deviation never drops below 80. The upper bounds only catch typing errors.
export const playerInputSchema = z
  .object({
    nick: z.string().trim().min(1).max(60),
    race: raceSchema,
    mmr: z.number().min(0).max(10000),
    deviation: z.number().min(80).max(1000),
  })
  .strict();
export type PlayerInput = z.infer<typeof playerInputSchema>;

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
const signupPlatformSchema = z.enum(['manual', 'twitch', 'youtube']);
const seasonStats = {
  games: z.number().int().nonnegative(),
  winRatio: z.number().int().min(0).max(100).nullable(),
};
// The public queue. Ratings, profiles and account links belong only to the admin variant below.
export const publicSignupSchema = z.object({
  id: objectId,
  nick: z.string(),
  platform: signupPlatformSchema,
  isNew: z.boolean(),
  lobby: z.number().int().positive().nullable(),
  ...seasonStats,
});
export type PublicSignup = z.infer<typeof publicSignupSchema>;
export const adminSignupSchema = publicSignupSchema.extend({
  link: z.string().nullable(),
  player: playerInputSchema.nullable(),
});
export type AdminSignup = z.infer<typeof adminSignupSchema>;

export const sideSchema = z.enum(['A', 'B']);
export type Side = z.infer<typeof sideSchema>;
export const balanceSchema = z.object({
  level: z.enum(['even', 'light', 'heavy']),
  side: sideSchema.nullable(),
});
export type Balance = z.infer<typeof balanceSchema>;
// The image is a link, so the polled lobby never carries the picture itself.
const roundMapSchema = z.object({ id: objectId, name: z.string(), image: z.string().nullable() });
export type RoundMap = z.infer<typeof roundMapSchema>;
const squadPlayerSchema = publicPlayerSchema.extend({ rank: z.string() });
export type SquadPlayer = z.infer<typeof squadPlayerSchema>;
const lobbyCardSchema = z.object({
  id: objectId,
  number: z.number().int().positive(),
  round: z.number().int().positive(),
  paused: z.boolean(),
  map: roundMapSchema.nullable(),
  balance: balanceSchema,
  teamA: z.array(squadPlayerSchema),
  teamB: z.array(squadPlayerSchema),
});
export type PublicLobbyCard = z.infer<typeof lobbyCardSchema>;
const ratedPlayerSchema = squadPlayerSchema.extend({ id: objectId, mmr: z.number() });
export type RatedPlayer = z.infer<typeof ratedPlayerSchema>;
const adminLobbyCardSchema = lobbyCardSchema.extend({
  teamA: z.array(ratedPlayerSchema),
  teamB: z.array(ratedPlayerSchema),
  // Points for a win of each team. Only the weaker one can get the bonus.
  points: z.object({ A: z.number(), B: z.number(), loss: z.number() }),
});
export type AdminLobbyCard = z.infer<typeof adminLobbyCardSchema>;
const candidateSchema = z.object({
  signupId: objectId.nullable(),
  playerId: objectId.nullable(),
  nick: z.string(),
  platform: signupPlatformSchema,
  race: raceSchema.nullable(),
  mmr: z.number().nullable(),
  selected: z.boolean(),
  takenBy: z.number().int().positive().nullable(),
  ...seasonStats,
});
export type Candidate = z.infer<typeof candidateSchema>;
const editorSchema = z.object({
  id: objectId,
  number: z.number().int().positive(),
  round: z.number().int().positive(),
  isNew: z.boolean(),
  map: roundMapSchema.nullable(),
  candidates: z.array(candidateSchema),
  teamA: z.array(ratedPlayerSchema),
  teamB: z.array(ratedPlayerSchema),
  balance: balanceSchema.nullable(),
  // The streamer changed the sides, so they differ from the automatic split.
  manual: z.boolean(),
});
export type SquadEditor = z.infer<typeof editorSchema>;
// The last three belong to YouTube: no live stream, no working API key, used up daily limit.
export const chatStatusSchema = z.enum([
  'off',
  'connecting',
  'connected',
  'missing',
  'waiting',
  'key',
  'quota',
]);
export type ChatStatus = z.infer<typeof chatStatusSchema>;

export const publicLobbySchema = z.object({
  season: z.object({ name: z.string(), phase: z.enum(['league', 'finals']) }).nullable(),
  round: z
    .object({
      sequence: z.number().int().positive(),
      open: z.boolean(),
      map: roundMapSchema.nullable(),
    })
    .nullable(),
  signups: z.array(publicSignupSchema),
  lobbies: z.array(lobbyCardSchema),
});
export type PublicLobby = z.infer<typeof publicLobbySchema>;
export const adminLobbySchema = publicLobbySchema.extend({
  signups: z.array(adminSignupSchema),
  lobbies: z.array(adminLobbyCardSchema),
  editor: editorSchema.nullable(),
  chat: chatStatusSchema,
  youtube: chatStatusSchema,
});
export type AdminLobby = z.infer<typeof adminLobbySchema>;
export const selectionSchema = z.object({ playerId: objectId, selected: z.boolean() }).strict();
export type Selection = z.infer<typeof selectionSchema>;
/** Sides set by the streamer, first the three players of team A. Null brings back the automatic split. */
export const orderSchema = z
  .object({
    order: z
      .array(objectId)
      .length(6)
      .refine((ids) => new Set(ids).size === 6)
      .nullable(),
  })
  .strict();
export type Order = z.infer<typeof orderSchema>;
export const approvalSchema = z.object({ accept: z.boolean() }).strict();
export type Approval = z.infer<typeof approvalSchema>;
export const winnerSchema = z.object({ winner: sideSchema }).strict();
export type Winner = z.infer<typeof winnerSchema>;
export const wheelMapSchema = z.object({ id: objectId, name: z.string() });
export type WheelMap = z.infer<typeof wheelMapSchema>;

export const queuePlayerSchema = z.object({
  id: objectId,
  nick: z.string(),
  platform: signupPlatformSchema,
  queued: z.boolean(),
  ...seasonStats,
});
export type QueuePlayer = z.infer<typeof queuePlayerSchema>;
export const linkInputSchema = z.object({ playerId: objectId }).strict();
export const signupInputSchema = z.union([
  linkInputSchema,
  z.object({ player: playerInputSchema }).strict(),
]);
export type SignupInput = z.infer<typeof signupInputSchema>;

const tierPlayerSchema = publicPlayerSchema.extend({ id: objectId });
const tierSchema = rankSchema
  .pick({ name: true, short: true, image: true })
  .strip()
  .extend({ players: z.array(tierPlayerSchema) });
// Thresholds and ratings stay hidden from players, so the public variant carries neither.
export const publicTiersSchema = z.object({
  season: z.string().nullable(),
  tiers: z.array(tierSchema),
});
export type PublicTiers = z.infer<typeof publicTiersSchema>;
export const adminTiersSchema = publicTiersSchema.extend({
  tiers: z.array(
    tierSchema.extend({ players: z.array(tierPlayerSchema.extend({ mmr: z.number() })) }),
  ),
});
export type AdminTiers = z.infer<typeof adminTiersSchema>;

const accountPlatformSchema = z.enum(['twitch', 'youtube']);
export type ChatPlatform = z.infer<typeof accountPlatformSchema>;
export const channelSchema = z.object({
  platform: accountPlatformSchema,
  channel: z.string(),
  status: chatStatusSchema,
});
export type Channel = z.infer<typeof channelSchema>;
// Accepts a login, an @login or a pasted channel address.
export const channelInputSchema = z
  .object({
    channel: z
      .string()
      .trim()
      .toLowerCase()
      .transform((value) => value.replace(/^(https?:\/\/)?(www\.|m\.)?twitch\.tv\//, ''))
      .transform((value) => value.replace(/^@/, '').replace(/[/?#].*$/, ''))
      .pipe(z.string().regex(/^[a-z0-9_]{3,25}$/)),
  })
  .strict();
export type ChannelInput = z.infer<typeof channelInputSchema>;
// Accepts a handle, a channel id or a pasted channel address. Only the id is case sensitive.
export const youtubeInputSchema = z
  .object({
    channel: z
      .string()
      .trim()
      .transform((value) =>
        value.replace(/^(https?:\/\/)?(www\.|m\.)?youtube\.com\/(channel\/)?/i, ''),
      )
      .transform((value) => value.replace(/[/?#].*$/, ''))
      .transform((value) =>
        /^UC[\w-]{22}$/.test(value) ? value : '@' + value.replace(/^@/, '').toLowerCase(),
      )
      .pipe(z.string().regex(/^(UC[\w-]{22}|@[\p{L}\p{N}_.·-]{3,30})$/u)),
  })
  .strict();

export const adminPlayerSchema = playerInputSchema.extend({
  id: objectId,
  accounts: z.array(
    z.object({
      id: objectId,
      platform: accountPlatformSchema,
      handle: z.string(),
      url: z.string(),
    }),
  ),
});
export type AdminPlayer = z.infer<typeof adminPlayerSchema>;
const profileStateSchema = z.object({ race: raceSchema, mmr: z.number(), deviation: z.number() });
export const playerChangeSchema = z.object({
  id: objectId,
  date: z.string(),
  before: profileStateSchema,
  after: profileStateSchema,
});
export type PlayerChange = z.infer<typeof playerChangeSchema>;

const standingSchema = publicPlayerSchema.extend({
  id: objectId.nullable(),
  place: z.number().int().positive(),
  rank: z.string(),
  points: z.number(),
  wins: z.number().int(),
  losses: z.number().int(),
  form: z.array(z.boolean()).max(10),
  kind: z.enum(['MMR', 'PKT']),
});
export type Standing = z.infer<typeof standingSchema>;
export const publicRankingSchema = z.object({
  season: z.string().nullable(),
  finalists: z.number().int(),
  // Abbreviations from the highest rank down. They give every rank its colour.
  ranks: z.array(z.string()),
  rows: z.array(standingSchema),
});
export type PublicRanking = z.infer<typeof publicRankingSchema>;
const adminStandingSchema = standingSchema.extend({
  mmr: z.number().nullable(),
  deviation: z.number().nullable(),
});
export type AdminStanding = z.infer<typeof adminStandingSchema>;
export const adminRankingSchema = publicRankingSchema.extend({
  rows: z.array(adminStandingSchema),
});
export const profileSchema = z.object({
  season: z.string(),
  player: standingSchema,
  matches: z.array(
    z.object({ number: z.number().int(), map: z.string(), won: z.boolean(), points: z.number() }),
  ),
});
export type Profile = z.infer<typeof profileSchema>;

const ratingSchema = z.object({ mmr: z.number(), deviation: z.number() });
export const leagueMatchSchema = z.object({
  id: objectId,
  number: z.number().int().positive(),
  round: z.number().int().positive(),
  lobby: z.number().int().positive(),
  map: z.string(),
  date: z.string(),
  winner: sideSchema.nullable(),
  players: z.array(
    publicPlayerSchema.extend({
      side: sideSchema,
      points: z.number(),
      before: ratingSchema,
      after: ratingSchema,
    }),
  ),
});
export type LeagueMatch = z.infer<typeof leagueMatchSchema>;
export const matchListSchema = z.object({
  season: z.string().nullable(),
  // Results can change only while the league phase is open. Later the ranking is frozen.
  editable: z.boolean(),
  matches: z.array(leagueMatchSchema),
});
export type MatchList = z.infer<typeof matchListSchema>;
// Everyone may read the history, but ratings before and after a match stay with the streamer.
export const publicMatchListSchema = matchListSchema.pick({ season: true }).extend({
  matches: z.array(
    leagueMatchSchema.omit({ round: true, players: true }).extend({
      players: z.array(leagueMatchSchema.shape.players.element.omit({ before: true, after: true })),
    }),
  ),
});
export type PublicMatchList = z.infer<typeof publicMatchListSchema>;

export const statsScopeSchema = z.enum(['season', 'all']);
export type StatsScope = z.infer<typeof statsScopeSchema>;
const raceStatsSchema = z.object({
  race: raceSchema,
  players: z.number().int().nonnegative(),
  // Null until the race has played a counted match.
  winRatio: z.number().int().min(0).max(100).nullable(),
});
export type RaceStats = z.infer<typeof raceStatsSchema>;
export const statsSchema = z.object({
  season: z.string().nullable(),
  players: z.number().int().nonnegative(),
  matches: z.number().int().nonnegative(),
  top: z.number().int().nonnegative(),
  everyone: z.array(raceStatsSchema),
  best: z.array(raceStatsSchema),
  maps: z.array(z.object({ name: z.string(), matches: z.number().int().positive() })),
  ranks: z.array(
    z.object({ name: z.string(), short: z.string(), players: z.number().int().nonnegative() }),
  ),
});
export type Stats = z.infer<typeof statsSchema>;

const finalsGameSchema = z.object({
  id: objectId,
  // Positions of both teams on the list of teams.
  a: z.number().int().nonnegative(),
  b: z.number().int().nonnegative(),
  winner: sideSchema.nullable(),
  map: z.string().nullable(),
});
export type FinalsGame = z.infer<typeof finalsGameSchema>;
const finalsStandingSchema = z.object({
  team: z.number().int().nonnegative(),
  wins: z.number().int().nonnegative(),
  losses: z.number().int().nonnegative(),
  status: z.enum(['playing', 'tied', 'advanced', 'out']),
});
export type FinalsStanding = z.infer<typeof finalsStandingSchema>;
export const publicFinalsSchema = z.object({
  season: z.string().nullable(),
  phase: z.enum(['league', 'finals', 'closed']).nullable(),
  teams: z.array(z.object({ name: z.string(), players: z.array(publicPlayerSchema) })),
  standings: z.array(finalsStandingSchema),
  // The group first, then every tie-break round.
  rounds: z.array(
    z.object({
      teams: z.array(z.number().int().nonnegative()),
      slots: z.number().int().positive(),
      matches: z.array(finalsGameSchema),
    }),
  ),
  final: z.array(finalsGameSchema),
  score: z.object({ A: z.number().int(), B: z.number().int() }).nullable(),
  champion: z.number().int().nonnegative().nullable(),
});
export type PublicFinals = z.infer<typeof publicFinalsSchema>;
const finalsCandidateSchema = publicPlayerSchema.extend({
  id: objectId,
  place: z.number().int().positive().nullable(),
});
export type FinalsCandidate = z.infer<typeof finalsCandidateSchema>;
export const adminFinalsSchema = publicFinalsSchema.extend({
  seasonId: objectId.nullable(),
  finalists: z.number().int().nonnegative(),
  teams: z.array(
    z.object({ name: z.string(), players: z.array(publicPlayerSchema.extend({ id: objectId })) }),
  ),
  // Finalists by their place in the frozen ranking, then everyone else as possible reserves.
  candidates: z.array(finalsCandidateSchema),
  // The current library, to choose a map for every game.
  maps: z.array(wheelMapSchema),
});
export type AdminFinals = z.infer<typeof adminFinalsSchema>;
export const finalsTeamsSchema = z
  .object({
    teams: z
      .array(
        z
          .object({ name: z.string().trim().min(1).max(40), players: z.array(objectId).length(3) })
          .strict(),
      )
      .min(2)
      .refine((teams) => {
        const ids = teams.flatMap((team) => team.players);
        return new Set(ids).size === ids.length;
      })
      .refine(
        (teams) => new Set(teams.map((team) => team.name.toLowerCase())).size === teams.length,
      ),
  })
  .strict();
export type FinalsTeamsInput = z.infer<typeof finalsTeamsSchema>;
export const finalsResultSchema = z
  .object({
    winner: sideSchema.nullable(),
    // Agreement to drop later results that no longer make sense after a correction.
    discard: z.boolean().default(false),
  })
  .strict();
export type FinalsResultInput = z.infer<typeof finalsResultSchema>;
export const finalsMapSchema = z.object({ map: objectId.nullable() }).strict();

export const videoSchema = z.object({
  id: z.string().regex(/^[\w-]{11}$/),
  title: z.string(),
  date: z.string(),
});
export type Video = z.infer<typeof videoSchema>;

/** Where open pages listen for changes. */
export const livePath = '/api/live';
// "lobby" touches only signups and lobbies, "league" means that any other view may be out of date.
export type LiveTopic = 'lobby' | 'league';
