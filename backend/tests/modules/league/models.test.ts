import { expect, it, vi } from 'vitest';
import { installIndexes, Lobby, Reservation, Round } from '../../../src/modules/league/models.js';
import { Match } from '../../../src/modules/seasons/router.js';
import { useMemory } from '../../support/memory.js';

useMemory();

it('it should install the unique constraints once and retry after a failure', async () => {
  const create = vi.spyOn(Lobby, 'createIndexes').mockRejectedValueOnce(new Error('offline'));
  await expect(installIndexes()).rejects.toThrow('offline');
  await installIndexes();
  await installIndexes();
  expect(create).toHaveBeenCalledTimes(2);
});

it('it should enforce single reservations, lobby numbers and match numbers', async () => {
  await installIndexes();
  const id = new Round()._id;
  await Reservation.create({ playerId: id, lobbyId: id });
  await expect(
    Reservation.create({ playerId: id, lobbyId: new Round()._id }),
  ).rejects.toMatchObject({ code: 11000 });
  await Lobby.create({ roundId: id, number: 1, state: 'finished' });
  await Lobby.create({ roundId: id, number: 1, state: 'playing' });
  await expect(Lobby.create({ roundId: id, number: 1, state: 'draft' })).rejects.toMatchObject({
    code: 11000,
  });
  expect(Match.schema.indexes()).toContainEqual([
    { seasonId: 1, number: 1 },
    expect.objectContaining({ unique: true }),
  ]);
});
