import type { Types } from 'mongoose';
import {
  adminPlayerSchema,
  playerChangeSchema,
  type AdminPlayer,
  type PlayerInput,
} from '@pzw/shared';
import { put, type Write } from '../../db/journal.js';
import { Account, Change } from '../league/models.js';
import { Match, Player } from '../seasons/router.js';

type PlayerDoc = InstanceType<typeof Player>;
type State = { mmr: number; deviation: number; race: string };

function state(row: State) {
  return { mmr: row.mmr, deviation: row.deviation, race: row.race };
}

// Results and manual edits share one numbering, so a correction can replay them in order.
export async function nextOrder() {
  const [match, change] = await Promise.all([
    Match.findOne({}, 'order').sort({ order: -1 }),
    Change.findOne({}, 'order').sort({ order: -1 }),
  ]);
  return Math.max(match?.order ?? 0, change?.order ?? 0) + 1;
}

export async function logChange(entry: {
  playerId: Types.ObjectId;
  actorId: string;
  kind: 'manual' | 'result' | 'undo' | 'replay';
  before: State;
  after: State;
  order: number;
  matchId?: Types.ObjectId;
}): Promise<Write> {
  const last = await Change.findOne({ playerId: entry.playerId }).sort({ sequence: -1 });
  return put(
    new Change({
      ...entry,
      before: state(entry.before),
      after: state(entry.after),
      sequence: (last?.sequence ?? 0) + 1,
    }),
  );
}

export async function editPlayer(player: PlayerDoc, input: PlayerInput, actorId: string) {
  const before = state(player);
  const after = state(input);
  player.set(input);
  const writes = [await put(player)];
  if (JSON.stringify(before) !== JSON.stringify(after)) {
    writes.push(
      await logChange({
        playerId: player._id,
        actorId,
        kind: 'manual',
        before,
        after,
        order: await nextOrder(),
      }),
    );
  }
  return writes;
}

export async function readPlayers(): Promise<AdminPlayer[]> {
  const [players, accounts] = await Promise.all([Player.find(), Account.find()]);
  const byPlayer = Map.groupBy(accounts, (row) => String(row.playerId));
  return players
    .map((p) =>
      adminPlayerSchema.parse({
        id: p.id,
        nick: p.nick,
        ...state(p),
        accounts: (byPlayer.get(p.id) ?? []).map(({ platform, handle, url }) => ({
          platform,
          handle,
          url,
        })),
      }),
    )
    .sort((a, b) => a.nick.localeCompare(b.nick, 'pl'));
}

export async function readChanges(playerId: string) {
  const rows = await Change.find({ playerId, kind: 'manual' }).sort({ sequence: -1 });
  return rows.map((row) =>
    playerChangeSchema.parse({
      id: row.id,
      date: row.get('createdAt').toISOString(),
      before: row.before,
      after: row.after,
    }),
  );
}
