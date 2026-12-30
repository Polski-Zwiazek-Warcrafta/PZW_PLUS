import { z } from 'zod';
export const healthSchema = z.object({ ready: z.boolean() });
export const raceSchema = z.enum(['Ludzie', 'Orki', 'Nocne elfy', 'Nieumarli', 'Random']);
