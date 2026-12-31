import { expect, it } from 'vitest';
import {
  defaultSettings,
  settingsSchema,
  seasonActionSchema,
  createSeasonSchema,
  raceSchema,
  healthSchema,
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

it('it should require three different champions and a valid best of five', () => {
  const result = { team: 'A', players: ['x', 'y', 'z'], losses: 2 };
  for (const patch of [{ players: ['x', 'X', 'z'] }, { losses: 3 }, { team: ' ' }]) {
    expect(
      seasonActionSchema.safeParse({ action: 'close', result: { ...result, ...patch } }).success,
    ).toBe(false);
  }
  expect(seasonActionSchema.safeParse({ action: 'close', result }).success).toBe(true);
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
