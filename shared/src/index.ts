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
