import { randomInt } from 'node:crypto';
import { wheelMapSchema, type WheelMap } from '@pzw/shared';
import { commit, put } from '../../db/journal.js';
import { Refusal } from '../../middleware/change.js';
import { MapCycle, Round } from '../league/models.js';
import { LeagueMap } from '../maps/router.js';
import { currentRound } from './state.js';

const cycleId = 'PZW';

// Maps left in the shared cycle. After the last one every available map comes back.
async function readPool() {
  const [maps, cycle] = await Promise.all([
    LeagueMap.find({ archivedAt: null }, 'name').sort({ _id: 1 }),
    MapCycle.findById(cycleId),
  ]);
  const drawn = new Set((cycle?.drawn ?? []).map(String));
  const left = maps.filter((map) => !drawn.has(map.id));
  return left.length
    ? { pool: left, cycle, restarted: false }
    : { pool: maps, cycle, restarted: true };
}

export async function readWheel(): Promise<WheelMap[]> {
  const { pool } = await readPool();
  return pool.map((map) => wheelMapSchema.parse({ id: map.id, name: map.name }));
}

async function closedRound() {
  const { season, round } = await currentRound();
  if (season?.phase !== 'league') throw new Refusal(409, 'no_league_season');
  if (!round) throw new Refusal(409, 'no_round');
  if (!round.closedAt) throw new Refusal(409, 'listening');
  return round;
}

/** Brings every available map back. Maps already drawn for rounds and lobbies stay unchanged. */
export async function refillWheel() {
  await closedRound();
  await MapCycle.deleteOne({ _id: cycleId });
}

/** Every spin uses one map up, also when the streamer spins again. */
export async function drawMap(pick: (count: number) => number = randomInt) {
  const current = await closedRound();
  const { pool, cycle, restarted } = await readPool();
  if (!pool.length) throw new Refusal(409, 'no_maps');
  const [round, map] = await Promise.all([
    Round.findById(current._id),
    LeagueMap.findById(pool[pick(pool.length)]!._id),
  ]);
  if (!round || !map) throw new Refusal(409, 'stale_lobby');

  round.set('map', {
    mapId: map._id,
    name: map.name,
    image: map.image ?? null,
    hasImage: !!map.image,
  });
  const next = cycle ?? new MapCycle({ _id: cycleId });
  next.drawn = [...(restarted ? [] : next.drawn), map._id];
  await commit([await put(round), await put(next)]);
}

export async function readRoundImage(roundId: string) {
  const round = await Round.findById(roundId, 'map');
  const data = round?.map?.image?.split(',')[1];
  return data ? Buffer.from(data, 'base64') : null;
}
