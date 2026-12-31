import { beforeEach, expect, it, vi } from 'vitest';
import * as state from '../../../src/modules/matches/state.js';
import { useApi } from '../../support/api.js';
import { clearMemory } from '../../support/memory.js';
import { Refusal } from '../../../src/middleware/change.js';

vi.mock('../../../src/modules/matches/state.js', () => ({
  changeWinner: vi.fn(),
  recordResult: vi.fn(),
  removeMatch: vi.fn(),
  readMatches: vi.fn(async () => ({ season: 'S', editable: true, matches: [] })),
}));

const { admin, connection, visit } = useApi();
const path = '/matches/' + 'a'.repeat(24) + '/winner';

beforeEach(() => {
  clearMemory();
  vi.mocked(state.changeWinner).mockReset();
  connection.ready = true;
});

it('it should pass the winner or its removal together with the author', async () => {
  const owner = '000000000000000000000001';
  expect((await admin(path, 'PUT', { winner: 'B' })).body.season).toBe('S');
  expect(state.changeWinner).toHaveBeenCalledWith('a'.repeat(24), 'B', owner);
  await admin(path, 'DELETE');
  expect(state.changeWinner).toHaveBeenLastCalledWith('a'.repeat(24), null, owner);
});

it('it should remove a match only for the administrator', async () => {
  const id = 'a'.repeat(24);
  expect((await visit('/admin/matches/' + id, 'DELETE')).status).toBe(401);
  expect((await admin('/matches/x', 'DELETE')).status).toBe(400);
  expect(state.removeMatch).not.toHaveBeenCalled();
  expect((await admin('/matches/' + id, 'DELETE')).body.season).toBe('S');
  expect(state.removeMatch).toHaveBeenCalledWith(id, '000000000000000000000001');
  expect(state.changeWinner).not.toHaveBeenCalled();
});

it('it should reject invalid winners, identifiers and stale corrections', async () => {
  expect((await admin(path, 'PUT', { winner: 'C' })).status).toBe(400);
  expect((await admin('/matches/x/winner', 'DELETE')).status).toBe(400);
  expect(state.changeWinner).not.toHaveBeenCalled();
  vi.mocked(state.changeWinner).mockRejectedValue(new Refusal(409, 'stale_match'));
  expect((await admin(path, 'DELETE')).body).toEqual({ error: 'stale_match' });
});

it('it should publish the history without ratings and allow no public changes', async () => {
  const rating = { mmr: 1500, deviation: 90 };
  vi.mocked(state.readMatches).mockResolvedValueOnce({
    season: 'S',
    editable: true,
    matches: [
      {
        id: 'a'.repeat(24),
        number: 1,
        round: 1,
        lobby: 1,
        map: 'Feralas',
        date: '2026-12-31T12:00:00.000Z',
        winner: 'A',
        players: [
          { nick: 'Ala', race: 'Orki', side: 'A', points: 3, before: rating, after: rating },
        ],
      },
    ],
  });
  const { status, text } = await visit('/matches');
  expect(status).toBe(200);
  expect(text).toContain('"points":3');
  expect(text).not.toMatch(/mmr|deviation|before|after|editable/);
  expect((await visit(path, 'DELETE')).status).not.toBe(200);
  expect(state.changeWinner).not.toHaveBeenCalled();
  connection.ready = false;
  expect((await visit('/matches')).status).toBe(503);
});

it('it should keep the full history private and report an unavailable database', async () => {
  expect((await visit('/admin/matches')).status).toBe(401);
  expect((await admin('/matches')).status).toBe(200);
  connection.ready = false;
  expect((await admin('/matches')).status).toBe(503);
});
