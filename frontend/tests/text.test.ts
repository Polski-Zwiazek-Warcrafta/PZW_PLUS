import { it, expect } from 'vitest';
import { decimal, moment, pad, plural, rankColor, signed } from '../src/text';

it.each([
  [0, 'gier'],
  [1, 'gra'],
  [2, 'gry'],
  [4, 'gry'],
  [5, 'gier'],
  [12, 'gier'],
  [14, 'gier'],
  [21, 'gier'],
  [22, 'gry'],
  [112, 'gier'],
])('it should use the correct Polish form for %i', (count, form) => {
  expect(plural(count, 'gra', 'gry', 'gier')).toBe(count + ' ' + form);
});

it('it should format numbers with Polish commas and signs', () => {
  expect(pad(4)).toBe('04');
  expect(pad(117)).toBe('117');
  expect(decimal(1650.4)).toBe('1650');
  expect(decimal(69.44, 1)).toBe('69,4');

  expect([3, -1, 0, -0.2].map((value) => signed(value))).toEqual(['+3', '−1', '0', '0']);

  expect(moment('2026-12-31T12:00:00.000Z')).toContain('2026');
});

it('it should spread the rank colours over any number of ranks', () => {
  expect(rankColor(0, 13)).toBe('#ff9595');
  expect(rankColor(12, 13)).toBe('#ffacce');
  expect(rankColor(1, 13)).toContain('color-mix');
  expect(rankColor(0, 1)).toBe('#ff9595');
  expect(rankColor(-1, 3)).toBe('#ff9595');
});
