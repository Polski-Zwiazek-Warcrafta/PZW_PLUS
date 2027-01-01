import { beforeEach, expect, it } from 'vitest';
import { createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { connection, visit } = useApi();

beforeEach(() => {
  clearMemory();
  connection.ready = true;
});

it('it should serve public statistics of the season by default', async () => {
  expect((await visit('/stats')).body).toMatchObject({ season: null, players: 0 });
  await createSeason();
  const { status, body, text } = await visit('/stats');
  expect(status).toBe(200);
  expect(body).toMatchObject({ season: 'Sezon 01', matches: 0, top: 15 });
  expect(text).not.toMatch(/mmr|deviation|threshold/);
  expect((await visit('/stats?scope=all')).status).toBe(200);
});

it('it should refuse an unknown scope and an unavailable database', async () => {
  expect((await visit('/stats?scope=x')).status).toBe(400);
  connection.ready = false;
  expect((await visit('/stats')).status).toBe(503);
});
