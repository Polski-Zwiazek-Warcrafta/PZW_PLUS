import { expect, it } from 'vitest';
import { raceSchema, healthSchema } from '../src/index.js';

it('it should reject unknown races and invalid API responses', () => {
  expect(raceSchema.safeParse('Elf').success).toBe(false);
  expect(healthSchema.safeParse({ ready: 1 }).success).toBe(false);
});
