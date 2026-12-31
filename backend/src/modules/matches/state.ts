import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';
import { matchListSchema, type MatchList, type Side } from '@pzw/shared';
import { commit, drop, put, type Write } from '../../db/journal.js';
import { Refusal } from '../../middleware/change.js';
import { Change, Lobby, Reservation, Round, Signup } from '../league/models.js';
import { logChange, nextOrder } from '../players/state.js';
import { balance, winChance } from '../ranking/engine.js';
import { replay, type LedgerMatch } from '../ranking/replay.js';
import { Enrollment, Match, Player, Season } from '../seasons/router.js';
import { matchRules, readSettings } from '../settings/router.js';

type MatchDoc = HydratedDocument<InstanceType<typeof Match>>;

function ledger(match: MatchDoc): LedgerMatch {
  return {
    id: match.id,
    order: match.order,
    seasonId: String(match.seasonId),
    rules: match.rules!,
    winner: (match.winner as Side | null | undefined) ?? null,
    players: match.players.map((p) => ({
      playerId: String(p.playerId),
      side: p.side as Side,
      points: p.points,
      before: { mmr: p.before!.mmr, deviation: p.before!.deviation },
      after: { mmr: p.after!.mmr, deviation: p.after!.deviation },
    })),
  };
}

// Prepares every document changed by one result. Nothing is saved here.
async function settle(match: MatchDoc, winner: Side | null, actorId: string, order: number) {
  const target = ledger(match);
  const [later, edits] = match.isNew
    ? [[], []]
    : await Promise.all([
        Match.find({ order: { $gt: match.order } }),
        Change.find({ kind: 'manual', order: { $gt: match.order } }),
      ]);

  const result = replay(
    target,
    winner,
    later.map((row) => ledger(row as MatchDoc)),
    edits.map((row) => ({
      order: row.order,
      playerId: String(row.playerId),
      before: row.before!,
      after: row.after!,
    })),
  );

  const writes: Write[] = [];
  const docs = new Map([match, ...(later as MatchDoc[])].map((row) => [row.id as string, row]));
  for (const row of result.matches) {
    const doc = docs.get(row.id)!;
    doc.set('winner', row.winner ?? undefined);

    doc.set(
      'players',
      doc.players.map((p, i) => {
        const { points, before, after } = row.players[i]!;
        return { playerId: p.playerId, race: p.race, side: p.side, points, before, after };
      }),
    );

    writes.push(await put(doc));
  }

  const own = new Set(target.players.map((p) => p.playerId));
  const players = await Player.find({ _id: { $in: [...result.ratings.keys()] } });
  for (const player of players) {
    const before = { mmr: player.mmr, deviation: player.deviation, race: player.race };
    const rating = result.ratings.get(player.id)!;
    if (before.mmr === rating.mmr && before.deviation === rating.deviation) continue;
    player.set(rating);
    writes.push(await put(player));
    writes.push(
      await logChange({
        playerId: player._id,
        actorId,
        matchId: match._id as Types.ObjectId,
        kind: !own.has(player.id) ? 'replay' : winner ? 'result' : 'undo',
        before,
        after: { ...rating, race: player.race },
        order,
      }),
    );
  }

  const enrollments = await Enrollment.find({
    playerId: { $in: result.totals.map((row) => row.playerId) },
  });
  for (const row of result.totals) {
    const enrollment =
      enrollments.find(
        (e) => String(e.playerId) === row.playerId && String(e.seasonId) === row.seasonId,
      ) ?? new Enrollment({ playerId: row.playerId, seasonId: row.seasonId });
    enrollment.points += row.points;
    enrollment.wins += row.wins;
    enrollment.losses += row.losses;
    // A player whose only match was undone returns to the state from before that match.
    if (enrollment.wins + enrollment.losses > 0) writes.push(await put(enrollment));
    else if (!enrollment.isNew) writes.push(drop(enrollment));
  }
  return writes;
}

async function requireLeague() {
  const season = await Season.findOne({ phase: { $in: ['league', 'finals'] } });
  if (season?.phase !== 'league') throw new Refusal(409, 'no_league_season');
  return season;
}

export async function recordResult(lobbyId: string, winner: Side, actorId: string) {
  const season = await requireLeague();
  const lobby = await Lobby.findOne({ _id: lobbyId, state: 'playing' });
  if (!lobby) throw new Refusal(404, 'missing_lobby');
  if (lobby.editing) throw new Refusal(409, 'editing');
  const round = await Round.findOne({ _id: lobby.roundId }, '-map.image');
  if (!round?.map) throw new Refusal(409, 'missing_map');

  const ids = [...lobby.teamA, ...lobby.teamB];
  const [players, settings, last, order] = await Promise.all([
    Player.find({ _id: { $in: ids } }),
    readSettings(),
    Match.findOne({ seasonId: season._id }, 'number').sort({ number: -1 }),
    nextOrder(),
  ]);
  const byId = new Map(players.map((p) => [p.id as string, p]));

  const teams = [lobby.teamA, lobby.teamB].map((team) =>
    team.map((id) => {
      const player = byId.get(String(id));
      if (!player) throw new Refusal(409, 'missing_player');
      return player;
    }),
  );

  if (balance(winChance(teams[0]!, teams[1]!)).level === 'heavy' && !lobby.accepted) {
    throw new Refusal(409, 'paused');
  }

  const match = new Match({
    seasonId: season._id,
    lobbyId: lobby._id,
    number: (last?.number ?? 0) + 1,
    order,
    round: round.sequence,
    lobbyNumber: lobby.number,
    playedAt: new Date(),
    map: { mapId: round.map.mapId, name: round.map.name },
    rules: matchRules(settings),
    players: teams.flatMap((team, i) =>
      team.map((p) => {
        const rating = { mmr: p.mmr, deviation: p.deviation };
        return {
          playerId: p._id,
          race: p.race,
          side: i ? 'B' : 'A',
          points: 0,
          before: rating,
          after: rating,
        };
      }),
    ),
  }) as MatchDoc;

  const writes = await settle(match, winner, actorId, order);
  lobby.state = 'finished';
  writes.push(await put(lobby));
  for (const row of await Reservation.find({ lobbyId: lobby._id })) writes.push(drop(row));

  const signups = await Signup.find({ _id: { $in: lobby.signups }, consumedAt: null });
  for (const row of signups) {
    row.consumedAt = new Date();
    writes.push(await put(row));
  }

  await commit(writes);
}

/** Clears a result, or names the winner of a match which has none. */
export async function changeWinner(matchId: string, winner: Side | null, actorId: string) {
  const season = await requireLeague();
  const match = await Match.findOne({ _id: matchId, seasonId: season._id });
  if (!match) throw new Refusal(404, 'missing_match');
  // Repeated clicks and stale panels must not apply the same correction twice.
  if (!match.winner === !winner) throw new Refusal(409, 'stale_match');
  await commit(await settle(match as MatchDoc, winner, actorId, await nextOrder()));
}

/** Removes a match for good, together with everything it gave to its players and later matches. */
export async function removeMatch(matchId: string, actorId: string) {
  const season = await requireLeague();
  const match = await Match.findOne({ _id: matchId, seasonId: season._id });
  if (!match) throw new Refusal(404, 'missing_match');
  const writes = match.winner
    ? await settle(match as MatchDoc, null, actorId, await nextOrder())
    : [];

  await commit([...writes.filter((write) => !write.id.equals(match._id)), drop(match)]);
}

export async function readMatches(): Promise<MatchList> {
  const season = await Season.findOne({ phase: { $in: ['league', 'finals'] } });
  const matches = season ? await Match.find({ seasonId: season._id }).sort({ number: -1 }) : [];
  const ids = new Set(matches.flatMap((m) => m.players.map((p) => String(p.playerId))));
  const players = await Player.find({ _id: { $in: [...ids] } }, 'nick');
  const nicks = new Map(players.map((p) => [p.id as string, p.nick]));

  return matchListSchema.parse({
    season: season?.name ?? null,
    editable: season?.phase === 'league',
    matches: matches.map((m) => ({
      id: m.id,
      number: m.number,
      round: m.round,
      lobby: m.lobbyNumber,
      map: m.map.name,
      date: m.playedAt.toISOString(),
      winner: m.winner ?? null,
      players: m.players.map((p) => ({
        nick: nicks.get(String(p.playerId)) ?? '—',
        race: p.race,
        side: p.side,
        points: p.points,
        before: p.before,
        after: p.after,
      })),
    })),
  });
}
