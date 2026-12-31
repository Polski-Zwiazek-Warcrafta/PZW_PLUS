import { once } from 'node:events';
import { createServer } from 'node:http';
import express from 'express';
import { it, expect, vi, afterEach } from 'vitest';
import { adminTiersSchema, defaultSettings, publicTiersSchema } from '@pzw/shared';
import { createApp } from '../../../src/app.js';
import { Player, Season } from '../../../src/modules/seasons/router.js';
import { Revision } from '../../../src/modules/settings/router.js';
import { groupByRank, tiersRouter } from '../../../src/modules/tiers/router.js';

afterEach(() => {
  vi.restoreAllMocks();
});

const ranks = [
  { name: 'Blademaster', short: 'BM', threshold: 1600 },
  { name: 'Peon', short: 'PE', threshold: 1000 },
];

function row(nick: string, mmr: number) {
  return { id: nick, nick, race: 'Orki', mmr };
}

it('it should assign players at the exact threshold and sort them by rating', () => {
  const tiers = groupByRank([row('a', 1000), row('b', 1599.9), row('c', 1600)], ranks);

  expect(tiers.map((t) => [t.short, t.players.map((p) => p.nick)])).toEqual([
    ['BM', ['c']],
    ['PE', ['b', 'a']],
  ]);
});

it('it should show players below the lowest threshold in a separate row', () => {
  const tiers = groupByRank([row('a', 999)], ranks);
  expect(tiers.at(-1)).toMatchObject({ short: '—', name: 'Bez rangi', players: [{ nick: 'a' }] });
  expect(groupByRank([], ranks)).toHaveLength(2);
});

async function request(
  ready: boolean,
  schema: { parse: (value: unknown) => unknown } = publicTiersSchema,
) {
  const server = createServer(express().use(tiersRouter(() => ready, schema)));
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('address');
  const response = await fetch('http://127.0.0.1:' + address.port);
  const body = response.ok ? await response.json() : null;

  await new Promise<void>((resolve) => server.close(() => resolve()));

  return { status: response.status, body };
}

function mockData() {
  vi.spyOn(Season, 'findOne').mockResolvedValue({ name: 'Sezon 01' } as never);
  vi.spyOn(Revision, 'findOne').mockReturnValue({ sort: vi.fn().mockResolvedValue(null) } as never);
  vi.spyOn(Player, 'find').mockResolvedValue([
    new Player({ nick: 'Wiking', race: 'Orki', mmr: 1650, deviation: 80 }),
  ] as never);
}

it('it should hide ratings and thresholds from the public tier list', async () => {
  mockData();
  const { body } = await request(true);
  expect(body.season).toBe('Sezon 01');
  expect(body.tiers).toHaveLength(defaultSettings.ranks.length);
  expect(body.tiers[3].players[0]).toMatchObject({ nick: 'Wiking', race: 'Orki' });
  expect(JSON.stringify(body)).not.toMatch(/mmr|threshold|deviation/);
});

it('it should include ratings for the administrator', async () => {
  mockData();
  const { body } = await request(true, adminTiersSchema);
  expect(body.tiers[3].players[0].mmr).toBe(1650);
});

it('it should report an unavailable database', async () => {
  expect((await request(false)).status).toBe(503);
});

it('it should require a session for the administrator tier list', async () => {
  const server = createApp(() => true);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('address');
  expect((await fetch('http://127.0.0.1:' + address.port + '/api/admin/tiers')).status).toBe(401);

  await new Promise<void>((resolve) => server.close(() => resolve()));
});
