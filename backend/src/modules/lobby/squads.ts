import { Types } from 'mongoose';
import type { Order, Selection } from '@pzw/shared';
import { commit, drop, put, type Write } from '../../db/journal.js';
import { Refusal } from '../../middleware/change.js';
import { Lobby, Reservation, Signup } from '../league/models.js';
import { arrangeTeams } from '../ranking/engine.js';
import { Player } from '../seasons/router.js';
import { activeStates, currentRound } from './state.js';

type LobbyDoc = Awaited<ReturnType<typeof Lobby.find>>[number];

function has(ids: Types.ObjectId[], playerId: string) {
  return ids.some((id) => String(id) === playerId);
}

function approved(lobby: LobbyDoc) {
  return [...lobby.teamA, ...lobby.teamB];
}

function findEdited() {
  return Lobby.findOne({ $or: [{ state: 'draft' }, { state: 'playing', editing: true }] });
}

export async function refuseWhileEditing() {
  if (await findEdited()) throw new Refusal(409, 'editing');
}

async function requireLeague() {
  const { season, round } = await currentRound();
  if (season?.phase !== 'league') throw new Refusal(409, 'no_league_season');
  return round;
}

async function requireLobby(id: string, editing: boolean) {
  await requireLeague();
  const lobby = await Lobby.findOne({ _id: id, state: activeStates });
  if (!lobby) throw new Refusal(404, 'missing_lobby');
  if ((lobby.state === 'draft' || lobby.editing) !== editing) throw new Refusal(409, 'stale_lobby');
  return lobby;
}

// Reservations which stop being needed once the squad has exactly the given players.
async function release(lobby: LobbyDoc, keep: Types.ObjectId[]) {
  const rows = await Reservation.find({ lobbyId: lobby._id });
  return rows.filter((row) => !has(keep, String(row.playerId))).map(drop);
}

export async function addLobby() {
  const round = await requireLeague();
  if (!round) throw new Refusal(409, 'no_round');
  if (!round.closedAt) throw new Refusal(409, 'listening');
  await refuseWhileEditing();
  const last = await Lobby.findOne({ state: activeStates }).sort({ number: -1 });
  const lobby = new Lobby({ roundId: round._id, number: (last?.number ?? 0) + 1, state: 'draft' });
  await commit([await put(lobby)]);
}

export async function selectPlayer(id: string, { playerId, selected }: Selection) {
  const lobby = await requireLobby(id, true);
  if (has(lobby.selected, playerId) === selected) return;
  // Other people need a new split, so the sides set for the previous six no longer count.
  lobby.order = [];
  const writes: Write[] = [];

  if (!selected) {
    lobby.selected = lobby.selected.filter((row) => String(row) !== playerId);

    // The approved squad stays reserved until the replacement is saved.
    writes.push(...(await release(lobby, [...lobby.selected, ...approved(lobby)])));
  } else {
    if (lobby.selected.length >= 6) throw new Refusal(409, 'full');
    const reservation = await Reservation.findOne({ playerId });
    if (reservation && String(reservation.lobbyId) !== lobby.id) throw new Refusal(409, 'taken');
    if (!reservation) {
      const signup = await Signup.findOne({ roundId: lobby.roundId, playerId, consumedAt: null });
      if (!signup) throw new Refusal(409, 'not_queued');
      writes.push(await put(new Reservation({ playerId, lobbyId: lobby._id })));
    }
    lobby.selected.push(new Types.ObjectId(playerId));
  }

  writes.push(await put(lobby));
  await commit(writes);
}

/** Saves the sides set by the streamer, or brings back the automatic split. */
export async function orderSquad(id: string, { order }: Order) {
  const lobby = await requireLobby(id, true);
  if (order && lobby.selected.length !== 6) throw new Refusal(409, 'incomplete');
  if (order?.some((playerId) => !has(lobby.selected, playerId))) {
    throw new Refusal(409, 'stale_lobby');
  }

  lobby.order = (order ?? []).map((playerId) => new Types.ObjectId(playerId));

  await commit([await put(lobby)]);
}

/** Saves the selection with the sides set by the streamer, or else with the most even ones. */
export async function approveSquad(id: string, accept: boolean) {
  const lobby = await requireLobby(id, true);
  if (lobby.selected.length !== 6) throw new Refusal(409, 'incomplete');
  const ids = [...lobby.selected];
  const [players, reservations, signups] = await Promise.all([
    Player.find({ _id: { $in: ids } }),
    Reservation.countDocuments({ playerId: { $in: ids }, lobbyId: lobby._id }),
    Signup.find({ roundId: lobby.roundId, playerId: { $in: ids }, consumedAt: null }),
  ]);
  if (players.length !== 6 || reservations !== 6) throw new Refusal(409, 'taken');

  const { teamA, teamB } = arrangeTeams(players, lobby.order.map(String));

  lobby.set({
    state: 'playing',
    editing: false,
    accepted: accept,
    teamA: teamA.map((p) => p._id),
    teamB: teamB.map((p) => p._id),
    signups: signups.map((row) => row._id),
  });

  await commit([await put(lobby), ...(await release(lobby, ids))]);
}

export async function editSquad(id: string) {
  const lobby = await requireLobby(id, false);
  await refuseWhileEditing();
  lobby.set({ editing: true, selected: approved(lobby), order: approved(lobby) });
  await commit([await put(lobby)]);
}

/** Drops a new draft, or brings back the approved squad of an existing lobby. */
export async function cancelEditing(id: string) {
  const lobby = await requireLobby(id, true);
  if (lobby.state === 'draft') {
    await commit([drop(lobby), ...(await release(lobby, []))]);
    return;
  }
  const squad = approved(lobby);
  lobby.set({ editing: false, selected: squad, order: [] });
  await commit([await put(lobby), ...(await release(lobby, squad))]);
}

export async function acceptAdvantage(id: string) {
  const lobby = await requireLobby(id, false);
  lobby.accepted = true;
  await commit([await put(lobby)]);
}

export async function removeLobby(id: string) {
  await requireLeague();
  const lobby = await Lobby.findOne({ _id: id, state: activeStates });
  if (!lobby) throw new Refusal(404, 'missing_lobby');
  lobby.set({ state: 'cancelled', editing: false });
  await commit([await put(lobby), ...(await release(lobby, []))]);
}
