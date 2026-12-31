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

const mapId = z.string().regex(/^[a-f0-9]{24}$/);
export const createSeasonSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Podaj nazwę sezonu.')
      .max(100, 'Nazwa może mieć do 100 znaków.'),
    finalists: z.number().int().min(6).multipleOf(3).default(15),
    minimumGames: z.number().int().min(0).default(40),
    mapIds: z
      .array(mapId)
      .refine((ids) => new Set(ids).size === ids.length)
      .default([]),
  })
  .strict();
export type CreateSeason = z.infer<typeof createSeasonSchema>;
export const activeSeasonSchema = createSeasonSchema.extend({
  id: z.string(),
  phase: z.enum(['league', 'finals']),
});
export const publicSeasonSchema = z.object({ name: z.string() }).nullable();
export const seasonPanelSchema = z.object({
  players: z.number().int().nonnegative().default(0),
  matches: z.number().int().nonnegative().default(0),
  closed: z.array(z.object({ id: z.string(), name: z.string() })).default([]),
  active: activeSeasonSchema.nullable(),
  maps: z.array(z.object({ id: mapId, name: z.string() })),
});
export type SeasonPanel = z.infer<typeof seasonPanelSchema>;
