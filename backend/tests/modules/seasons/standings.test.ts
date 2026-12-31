import { it, expect } from 'vitest';
import { defaultSettings } from '@pzw/shared';
import { freezeStandings } from '../../../src/modules/seasons/standings.js';
const rows = Array.from({ length: 6 }, (_, i) => ({
  nick: 'P' + i,
  id: String(i),
  race: 'Orki' as const,
  points: i,
  mmr: 1800 - 100 * i,
  wins: 40 + i,
  losses: 0,
}));

it.each([0, 1, 2, 3, 4, 5, 6])(
  'it should reserve at most four places for %i qualified players',
  (n) => {
    const data = rows.map((r, i) => ({ ...r, wins: i < n ? 40 : 39 }));
    const count = Math.min(4, n);
    const result = freezeStandings(data, 40, defaultSettings.ranks);

    expect(result.map((r) => r.nick)).toEqual(
      [...rows.slice(0, count), ...rows.slice(count).reverse()].map((r) => r.nick),
    );

    expect(result[0]).not.toHaveProperty('mmr');
  },
);

it('it should keep places and ranks after rating and threshold changes', () => {
  const data = rows.map((r) => ({ ...r }));
  const old = freezeStandings(data, 40, defaultSettings.ranks);
  data[0]!.mmr = 500;
  const next = freezeStandings(data, 50, []);
  expect(old[0]).toMatchObject({ place: 1, rank: 'Blademaster', nick: 'P0' });
  expect(next[0]).toMatchObject({ place: 1, rank: '—', nick: 'P5' });
});

it('it should break ties by games then win rate', () => {
  const data = rows.map((r, i) => ({ ...r, mmr: 1700, points: 0, losses: 5 - i }));
  expect(freezeStandings(data, 40, [])[0]?.nick).toBe('P5');
  data[0]!.losses++;
  expect(freezeStandings(data, 40, [])[0]?.nick).toBe('P0');
});
