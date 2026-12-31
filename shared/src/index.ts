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
export const adminPlayersSchema = z.array(
  publicPlayerSchema.extend({ mmr: z.number(), deviation: z.number(), platform: z.string() }),
);
export type AdminPlayer = z.infer<typeof adminPlayersSchema>[number];
export const channelsSchema = z.array(
  z.object({ platform: z.enum(['twitch', 'youtube']), channelId: z.string() }),
);
export type Channel = z.infer<typeof channelsSchema>[number];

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
    players: z
      .array(z.string().trim().min(1).max(60))
      .length(3)
      .refine((rows) => new Set(rows.map((n) => n.toLowerCase())).size === 3),
    losses: z.number().int().min(0).max(2),
  })
  .strict();
export const seasonActionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('finals') }).strict(),
  z.object({ action: z.literal('close'), result: resultSchema }).strict(),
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
    { name: 'Blademaster', short: 'BM', threshold: 1800 },
    { name: 'Rifleman', short: 'RF', threshold: 1600 },
    { name: 'Sorceress', short: 'SR', threshold: 1400 },
    { name: 'Peon', short: 'PE', threshold: 1200 },
    { name: 'Kobold', short: 'KB', threshold: 1000 },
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
