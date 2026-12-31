import { beforeEach, expect, it } from 'vitest';
import { Enrollment } from '../../../src/modules/seasons/router.js';
import { createPlayers, createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, connection, visit } = useApi();
let id: string;

beforeEach(async () => {
  clearMemory();
  connection.ready = true;
  const season = await createSeason();
  const [player] = await createPlayers(1);
  id = player!.id;
  await Enrollment.create({ seasonId: season._id, playerId: id, points: 3, wins: 1 });
});

it('it should show ratings only to the streamer', async () => {
  const { text, body } = await visit('/ranking');
  expect(body.rows[0]).toMatchObject({ nick: 'P1', points: 3, place: 1 });
  expect(text).not.toMatch(/"mmr"|deviation/);
  expect((await admin('/ranking')).body.rows[0]).toMatchObject({ mmr: 1500, deviation: 100 });
  expect((await visit('/admin/ranking')).status).toBe(401);
});

it('it should serve public profiles', async () => {
  const { text, body } = await visit('/ranking/players/' + id);
  expect(body).toMatchObject({ season: 'Sezon 01', player: { nick: 'P1' }, matches: [] });
  expect(text).not.toMatch(/"mmr"|deviation/);
  expect((await visit('/ranking/players/' + 'a'.repeat(24))).status).toBe(404);
  expect((await visit('/ranking/players/x')).status).toBe(400);
});

it('it should report an unavailable database', async () => {
  connection.ready = false;
  expect((await visit('/ranking')).status).toBe(503);
});
