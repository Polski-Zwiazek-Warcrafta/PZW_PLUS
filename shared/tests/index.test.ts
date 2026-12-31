import { expect, it } from 'vitest';
import { createSeasonSchema, raceSchema, healthSchema } from '../src/index.js';

it('it should reject unknown races and invalid API responses', () => {
  expect(raceSchema.safeParse('Elf').success).toBe(false);
  expect(healthSchema.safeParse({ ready: 1 }).success).toBe(false);
});

it('it should normalize names and default the qualification rules', () => {
  expect(createSeasonSchema.parse({ name: ' Liga ' })).toEqual({
    name: 'Liga',
    finalists: 15,
    minimumGames: 40,
    mapIds: [],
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
  { mapIds: ['invalid'] },
  { mapIds: Array(2).fill('a'.repeat(24)) },
])('it should reject invalid season options %j', (options) => {
  expect(createSeasonSchema.safeParse({ name: 'Liga', ...options }).success).toBe(false);
});
