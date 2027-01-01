import type { Types } from 'mongoose';
import {
  adminPlayerSchema,
  playerChangeSchema,
  type AdminPlayer,
  type PlayerInput,
} from '@pzw/shared';
import { commit, drop, put, type Write } from '../../db/journal.js';
import { Refusal } from '../../middleware/change.js';
import {
  Account,
  Change,
  Lobby,
  Reservation,
  Round,
  Signup,
  Tournament,
} from '../league/models.js';
import { Match, Player, Season } from '../seasons/router.js';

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

/**
 * Detaches one chat account. Results stay with the player, because they may belong to another
 * account of the same person. A waiting signup becomes new again and can be linked correctly.
 */
export async function unlinkAccount(playerId: string, accountId: string) {
  const account = await Account.findOne({ _id: accountId, playerId });
  if (!account) throw new Refusal(404, 'missing_account');
  const { platform, externalId } = account;
  const own = { platform, externalId, playerId: account.playerId, consumedAt: null };
  const writes = [drop(account)];

  const reservation = await Reservation.findOne({ playerId: account.playerId });
  const lobby = reservation ? await Lobby.findById(reservation.lobbyId) : null;
  if (lobby && (await Signup.findOne({ ...own, roundId: lobby.roundId }))) {
    throw new Refusal(409, 'taken');
  }

  const season = await Season.findOne({ phase: 'league' });
  const round = season
    ? await Round.findOne({ seasonId: season._id }, '-map.image').sort({ sequence: -1 })
    : null;
  const signup = round ? await Signup.findOne({ ...own, roundId: round._id }) : null;
  if (signup) {
    signup.set('playerId', undefined);
    writes.push(await put(signup));
  }
  await commit(writes);
}

/**
 * Removes a player who has no match in the running season. Earlier seasons keep their name. The chat
 * accounts are released, so the next !join from them is a new signup.
 */
export async function removePlayer(playerId: string) {
  const player = await Player.findOne({ _id: playerId, archivedAt: null });
  if (!player) throw new Refusal(404, 'missing_player');
  if (await Reservation.findOne({ playerId })) throw new Refusal(409, 'taken');

  const season = await Season.findOne({ phase: { $in: ['league', 'finals'] } });
  if (season) {
    const seasonId = season._id;
    // A match without a result still has this player in its squad.
    if (await Match.findOne({ seasonId, 'players.playerId': player._id }, '_id')) {
      throw new Refusal(409, 'has_matches');
    }
    const tournament = await Tournament.findOne({ seasonId });
    if (tournament?.teams.some((team) => team.players.some((id) => String(id) === playerId))) {
      throw new Refusal(409, 'in_finals');
    }
  }

  const [accounts, signups] = await Promise.all([
    Account.find({ playerId }),
    Signup.find({ playerId, consumedAt: null }),
  ]);
  player.archivedAt = new Date();
  await commit([await put(player), ...accounts.map(drop), ...signups.map(drop)]);
}

export async function readPlayers(): Promise<AdminPlayer[]> {
  const [players, accounts] = await Promise.all([
    Player.find({ archivedAt: null }),
    Account.find(),
  ]);
  const byPlayer = Map.groupBy(accounts, (row) => String(row.playerId));
  return players
    .map((p) =>
      adminPlayerSchema.parse({
        id: p.id,
        nick: p.nick,
        ...state(p),
        accounts: (byPlayer.get(p.id) ?? []).map(({ id, platform, handle, url }) => ({
          id,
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
