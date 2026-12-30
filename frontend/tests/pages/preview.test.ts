import { it, expect } from 'vitest';
import { standings, ranks } from '../../src/pages/preview';

it('it should provide unique player names and known ranks', () => {
  expect(new Set(standings.map((r) => r[1])).size).toBe(standings.length);

  for (const row of standings) expect(ranks).toContain(row[3]);
});
