import { mount } from '@vue/test-utils';
import { it, expect } from 'vitest';
import type { PublicSignup } from '@pzw/shared';
import SignupTable from '../../../src/components/shared/SignupTable.vue';

function rows(count: number): PublicSignup[] {
  return Array.from({ length: count }, (_, i) => ({
    id: String(i).padStart(24, '0'),
    nick: 'P' + (i + 1),
    platform: 'twitch',
    lobby: null,
    isNew: i === 0,
    games: i,
    winRatio: i ? 50 : null,
  }));
}

it.each([
  [1, [1, 0]],
  [16, [16, 0]],
  [17, [16, 1]],
  [31, [16, 15]],
  [41, [21, 20]],
])('it should split %i signups into two columns', (count, sizes) => {
  const table = mount(SignupTable, { props: { signups: rows(count) } });

  expect(table.findAll('tbody').map((body) => body.findAll('tr').length)).toEqual(sizes);
});

it('it should keep numbering across columns and mark new players', () => {
  const table = mount(SignupTable, { props: { signups: rows(17) } });

  const cells = table.findAll('tbody tr').map((row) => row.findAll('td').map((c) => c.text()));

  expect(cells[0]).toEqual(['1', 'P1', 'Twitch', 'Nowy', '—']);
  expect(cells[16]).toEqual(['17', 'P17', 'Twitch', '16', '50%']);
});
