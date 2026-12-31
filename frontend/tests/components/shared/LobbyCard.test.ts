import { mount } from '@vue/test-utils';
import { expect, it } from 'vitest';
import type { Side } from '@pzw/shared';
import LobbyCard from '../../../src/components/shared/LobbyCard.vue';
import { card } from '../../support/data';

it('it should show both squads, the map and no actions to players', () => {
  const page = mount(LobbyCard, { props: { lobby: card } });
  expect(page.get('article').attributes('aria-label')).toBe('Lobby 01');
  expect(page.get('.balance').text()).toBe('Można grać');
  expect(page.get('.team-A').text()).toContain('AlaOrkiBM');
  expect(page.get('.team-B li span').attributes('data-race')).toBe('Ludzie');
  expect(page.get('img.thumb').attributes('src')).toBe(card.map!.image);
  expect(page.get('footer').text()).toBe('Mecz w toku');
  expect(page.find('button').exists()).toBe(false);
  expect(page.text()).not.toMatch(/1650|Tura/);
});

it.each([
  ['light', false, 'Lekka przewaga A', 'Będzie blisko'],
  ['heavy', false, 'Duża przewaga A', 'Kobold na testach'],
  ['heavy', true, 'Wstrzymano　•　duża przewaga A', 'Decyzja KroLu'],
] as const)('it should describe a %s advantage (paused: %s)', (level, paused, label, caption) => {
  const lobby = { ...card, paused, balance: { level, side: 'A' as Side } };
  const page = mount(LobbyCard, { props: { lobby } });
  expect(page.get('.balance').text()).toBe(label);
  expect(page.get('.map').text()).toContain(caption);
  expect(page.get('footer').text()).toBe(
    paused ? 'Czekamy na decyzję prowadzącego' : 'Mecz w toku',
  );
});

it('it should emit the winner and open the squad from the title', async () => {
  const page = mount(LobbyCard, { props: { lobby: card, editable: true } });
  const [a, b] = page.findAll('footer button');
  await a!.trigger('click');
  await b!.trigger('click');
  await page.get('h2 button').trigger('click');
  expect(page.emitted('win')).toEqual([['A'], ['B']]);
  expect(page.emitted('edit')).toHaveLength(1);
});

it('it should offer a decision instead of a result while paused', async () => {
  const lobby = { ...card, paused: true };
  const page = mount(LobbyCard, { props: { lobby, editable: true } });

  expect(page.findAll('button').map((row) => row.text())).toEqual([
    'Zmień graczy',
    'Graj mimo przewagi',
    'Usuń lobby',
  ]);

  for (const row of page.findAll('button')) await row.trigger('click');
  expect(Object.keys(page.emitted())).toEqual(expect.arrayContaining(['edit', 'accept', 'remove']));
});

it('it should block results without a map and every action while busy', async () => {
  const page = mount(LobbyCard, { props: { lobby: { ...card, map: null }, editable: true } });
  expect(page.get('.map').text()).toContain('Mapa do wylosowania');
  expect(page.findAll('footer button:not([disabled])')).toHaveLength(0);
  expect(page.get('footer button').attributes('title')).toBe('Najpierw wylosuj mapę');
  await page.setProps({ lobby: card, busy: true });
  expect(page.findAll('button:not([disabled])')).toHaveLength(0);
});
