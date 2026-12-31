import { beforeEach, expect, it } from 'vitest';
import { Player } from '../../../src/modules/seasons/router.js';
import { Round } from '../../../src/modules/league/models.js';
import { createSeason, useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';

const { admin, connection, visit } = useApi();
const input = { nick: 'Kobold', race: 'Orki', mmr: 1000, deviation: 200 };

beforeEach(() => {
  clearMemory();
  connection.ready = true;
});

it('it should add, edit and describe a player', async () => {
  const [player] = (await admin('/players', 'POST', input)).body;
  expect(player).toMatchObject({ ...input, accounts: [] });
  const edited = await admin('/players/' + player.id, 'PUT', { ...input, mmr: 1100 });
  expect(edited.body[0].mmr).toBe(1100);
  const changes = await admin('/players/' + player.id + '/changes');
  expect(changes.body[0]).toMatchObject({ before: { mmr: 1000 }, after: { mmr: 1100 } });
});

it('it should reject invalid data and unknown players', async () => {
  expect((await admin('/players', 'POST', { ...input, deviation: 79 })).status).toBe(400);
  expect((await admin('/players/' + 'a'.repeat(24), 'PUT', input)).status).toBe(404);
  expect((await admin('/players/x', 'PUT', input)).status).toBe(400);
  expect(await Player.countDocuments({})).toBe(0);
});

it('it should block edits while signups are open', async () => {
  const season = await createSeason();
  await Round.create({ seasonId: season._id, sequence: 1 });
  expect((await admin('/players', 'POST', input)).body.error).toBe('listening');
  expect((await admin('/players')).status).toBe(200);
});

it('it should hide players from guests and report an unavailable database', async () => {
  expect((await visit('/admin/players')).status).toBe(401);
  expect((await visit('/players')).status).toBe(404);
  connection.ready = false;
  expect((await admin('/players')).status).toBe(503);
});
