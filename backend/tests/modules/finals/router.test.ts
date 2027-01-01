import { beforeEach, expect, it } from 'vitest';
import { createMaps, createPlayers, createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, connection, visit } = useApi();

beforeEach(() => {
  clearMemory();
  connection.ready = true;
});

async function prepare() {
  const players = await createPlayers(6);
  const season = await createSeason({ phase: 'finals', finalists: 6 });
  const ids = players.map((p) => p.id as string);
  const teams = [
    { name: 'Wilki', players: ids.slice(0, 3) },
    { name: 'Koboldy', players: ids.slice(3) },
  ];
  return { season, teams };
}

it('it should run the finals from the teams to the champions and close the season', async () => {
  const { season, teams } = await prepare();
  const [map] = await createMaps('Feralas');
  const path = '/seasons/' + season.id;

  const close = () => admin(path, 'POST', { action: 'close' });

  let state = (await admin('/finals/teams', 'PUT', { teams })).body;
  const [match] = state.rounds[0].matches;
  state = (await admin('/finals/matches/' + match.id + '/map', 'PUT', { map: map!.id })).body;
  expect(state.rounds[0].matches[0].map).toBe('Feralas');

  const win = (id: string) => admin('/finals/matches/' + id + '/winner', 'PUT', { winner: 'B' });

  state = (await win(match.id)).body;
  expect((await close()).body).toEqual({ error: 'unfinished_finals' });
  for (const game of state.final.slice(0, 3)) await win(game.id);

  const view = (await visit('/finals')).body;
  expect(view.standings[0]).toMatchObject({ wins: 1, status: 'advanced' });
  expect(view.teams[view.champion].name).toBe(view.teams[view.final[0].b].name);

  expect((await close()).status).toBe(200);
  const [archived] = (await visit('/seasons/archive')).body;

  expect(archived.result).toEqual({
    team: view.teams[view.champion].name,
    players: view.teams[view.champion].players.map((p: { nick: string }) => p.nick),
    losses: 0,
  });

  expect((await visit('/finals')).body).toMatchObject({ phase: 'closed', score: { A: 0, B: 3 } });
  expect((await win(match.id)).body.error).toBe('no_finals');
});

it('it should show viewers only results', async () => {
  const { teams } = await prepare();
  await admin('/finals/teams', 'PUT', { teams });
  const { body, text } = await visit('/finals');
  expect(body.teams[0].players[0]).toEqual({ nick: 'P1', race: 'Orki' });
  expect(body).not.toHaveProperty('candidates');
  expect(body).not.toHaveProperty('seasonId');
  expect(body).not.toHaveProperty('maps');
  expect(text).not.toMatch(/mmr|deviation/i);
  for (const [path, method] of [
    ['', 'GET'],
    ['/teams', 'PUT'],
    ['/matches/' + body.rounds[0].matches[0].id + '/winner', 'PUT'],
    ['/matches/' + body.rounds[0].matches[0].id + '/map', 'PUT'],
  ] as const) {
    expect((await visit('/admin/finals' + path, method)).status).toBe(401);
  }
});

it('it should reject incomplete teams, repeated players and invalid results', async () => {
  const { teams } = await prepare();
  const [first, second] = teams as [(typeof teams)[0], (typeof teams)[0]];
  for (const wrong of [
    [first],
    [first, { ...second, players: second.players.slice(1) }],
    [first, { ...second, players: [first.players[0], ...second.players.slice(1)] }],
    [first, { ...second, name: 'WILKI' }],
    [first, { ...second, name: ' ' }],
  ]) {
    const { status, body } = await admin('/finals/teams', 'PUT', { teams: wrong });
    expect([status, body.error]).toEqual([400, 'invalid_teams']);
  }
  const id = 'a'.repeat(24);

  const winner = (body: object) => admin('/finals/matches/' + id + '/winner', 'PUT', body);

  expect((await winner({ winner: 'C' })).status).toBe(400);
  expect((await winner({ winner: 'A' })).body.error).toBe('no_teams');

  const map = (body: object, match = id) => admin(`/finals/matches/${match}/map`, 'PUT', body);

  expect((await map({ map: null }, 'x')).status).toBe(400);
  for (const body of [{}, { map: 'x' }]) {
    expect((await map(body)).body.error).toBe('invalid_map');
  }
  expect((await map({ map: id })).body.error).toBe('no_teams');
});

it('it should report an unavailable database', async () => {
  connection.ready = false;
  expect((await visit('/finals')).status).toBe(503);
  expect((await admin('/finals')).status).toBe(503);
});
