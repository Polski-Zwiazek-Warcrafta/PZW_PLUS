import type { Types } from 'mongoose';
import {
  adminLobbySchema,
  queuePlayerSchema,
  type AdminLobby,
  type QueuePlayer,
  type RoundMap,
  type Settings,
} from '@pzw/shared';
import { chat } from '../integrations/twitch.js';
import { youtubeChat } from '../integrations/youtube.js';
import { Account, Lobby, Reservation, Round, Signup } from '../league/models.js';
import { arrangeTeams, balance, seasonPoints, winChance } from '../ranking/engine.js';
import { Enrollment, Player, Season } from '../seasons/router.js';
import { rankOf } from '../seasons/standings.js';
import { readSettings } from '../settings/router.js';

type PlayerDoc = InstanceType<typeof Player>;
type LobbyDoc = Awaited<ReturnType<typeof Lobby.find>>[number];
type RoundDoc = Awaited<ReturnType<typeof Round.find>>[number];

export const activeStates = { $in: ['draft', 'playing'] as ('draft' | 'playing')[] };
// Pictures weigh up to a megabyte, so regular reads leave them in the database.
export const withoutImage = '-map.image';

export function accountUrl(platform: string, externalId: string, handle: string) {
  if (platform === 'twitch') return 'https://www.twitch.tv/' + encodeURIComponent(handle);
  return 'https://www.youtube.com/channel/' + encodeURIComponent(externalId);
}

export async function currentRound() {
  const season = await Season.findOne({ phase: { $in: ['league', 'finals'] } });
  const round = season
    ? await Round.findOne({ seasonId: season._id }, withoutImage).sort({ sequence: -1 })
    : null;
  return { season, round };
}

export async function signupsOpen() {
  const { round } = await currentRound();
  return !!round && !round.closedAt;
}

/** Start of the open signups, or null while the chat may not add anyone. */
export async function signupsSince() {
  const { season, round } = await currentRound();
  if (season?.phase !== 'league' || !round || round.closedAt) return null;
  return round.get('createdAt') as Date;
}

function stats(row?: { wins: number; losses: number }) {
  const games = row ? row.wins + row.losses : 0;
  return { games, winRatio: row && games ? Math.round((row.wins / games) * 100) : null };
}

async function seasonStats(seasonId: Types.ObjectId, playerIds?: Types.ObjectId[]) {
  const rows = await Enrollment.find({
    seasonId,
    ...(playerIds ? { playerId: { $in: playerIds } } : {}),
  });
  return new Map(rows.map((row) => [String(row.playerId), stats(row)]));
}

function describeMap(round: RoundDoc | undefined | null): RoundMap | null {
  if (!round?.map) return null;
  const { mapId, name, hasImage } = round.map;
  const image = hasImage ? `/api/lobby/rounds/${round.id}/map?v=${mapId}` : null;
  return { id: String(mapId), name, image };
}

function squad(ids: Types.ObjectId[], players: Map<string, PlayerDoc>) {
  return ids.flatMap((id) => players.get(String(id)) ?? []);
}

function describePlayers(players: PlayerDoc[], ranks: Settings['ranks']) {
  return players.map((p) => ({
    id: p.id,
    nick: p.nick,
    race: p.race,
    mmr: p.mmr,
    rank: rankOf(p.mmr, ranks)?.short ?? '—',
  }));
}

export async function readLobby(): Promise<AdminLobby> {
  const { season, round } = await currentRound();
  if (!season) {
    const empty = { season: null, round: null, signups: [], lobbies: [], editor: null };
    return { ...empty, chat: chat.status(), youtube: youtubeChat.status() };
  }

  const lobbies = await Lobby.find({ state: activeStates }).sort({ number: 1 });
  const edited = lobbies.find((row) => row.state === 'draft' || row.editing);
  const roundIds = [...new Set(lobbies.map((row) => String(row.roundId)))];
  const [rounds, signups, reservations, settings] = await Promise.all([
    Round.find({ _id: { $in: roundIds } }, withoutImage),
    Signup.find({
      roundId: { $in: [round?._id, edited?.roundId].filter((id) => id !== undefined) },
      consumedAt: null,
    }).sort({ _id: 1 }),
    Reservation.find(),
    readSettings(),
  ]);

  const ids = [
    ...signups.flatMap((row) => row.playerId ?? []),
    ...lobbies.flatMap((row) => [...row.teamA, ...row.teamB, ...row.selected]),
  ];
  const [found, results] = await Promise.all([
    Player.find({ _id: { $in: ids } }),
    seasonStats(season._id, ids),
  ]);
  const players = new Map(found.map((p) => [p.id as string, p]));
  const byRound = new Map(rounds.map((row) => [row.id as string, row]));
  const playing = lobbies.filter((row) => row.state === 'playing');
  // Viewers learn only about approved squads, so drafts never appear on the signup list.
  const placed = new Map(
    playing.flatMap((row) => [...row.teamA, ...row.teamB].map((id) => [String(id), row.number])),
  );

  return adminLobbySchema.parse({
    season: { name: season.name, phase: season.phase },
    round: round
      ? { sequence: round.sequence, open: !round.closedAt, map: describeMap(round) }
      : null,
    signups: signups
      .filter((row) => String(row.roundId) === round?.id)
      .map((row) => {
        const player = players.get(String(row.playerId));
        return {
          id: row.id,
          nick: player?.nick ?? row.nick,
          platform: row.platform,
          isNew: !player,
          lobby: placed.get(String(row.playerId)) ?? null,
          ...(results.get(String(row.playerId)) ?? stats()),
          link: row.externalId
            ? accountUrl(row.platform, row.externalId, row.handle ?? row.nick)
            : null,
          player: player
            ? {
                nick: player.nick,
                race: player.race,
                mmr: player.mmr,
                deviation: player.deviation,
              }
            : null,
        };
      }),
    lobbies: playing.map((row) => {
      const [teamA, teamB] = [squad(row.teamA, players), squad(row.teamB, players)];
      const chance = winChance(teamA, teamB);
      const state = balance(chance);
      return {
        id: row.id,
        number: row.number,
        round: byRound.get(String(row.roundId))?.sequence,
        map: describeMap(byRound.get(String(row.roundId))),
        paused: state.level === 'heavy' && !row.accepted,
        balance: state,
        points: {
          A: seasonPoints(chance, 'A', settings).win,
          B: seasonPoints(chance, 'B', settings).win,
          loss: settings.loss,
        },
        teamA: describePlayers(teamA, settings.ranks),
        teamB: describePlayers(teamB, settings.ranks),
      };
    }),
    editor: edited ? describeEditor(edited) : null,
    chat: chat.status(),
    youtube: youtubeChat.status(),
  });

  function describeEditor(lobby: LobbyDoc) {
    const own = byRound.get(String(lobby.roundId));
    const selected = squad(lobby.selected, players);
    const numbers = new Map(lobbies.map((row) => [row.id as string, row.number]));
    const taken = new Map(
      reservations
        .filter((row) => String(row.lobbyId) !== lobby.id)
        .map((row) => [String(row.playerId), numbers.get(String(row.lobbyId)) ?? null]),
    );
    const queue = signups.filter((row) => String(row.roundId) === String(lobby.roundId));
    const queued = new Set(queue.map((row) => String(row.playerId)));
    // Squad members stay selectable even after the signup list was cleared.
    const extra = new Set(
      [...lobby.teamA, ...lobby.teamB, ...lobby.selected]
        .map(String)
        .filter((id) => !queued.has(id)),
    );

    function candidate(playerId: string | null, signup?: (typeof signups)[number]) {
      const player = playerId ? players.get(playerId) : undefined;
      return {
        signupId: signup?.id ?? null,
        playerId: player?.id ?? null,
        nick: player?.nick ?? signup?.nick ?? '—',
        platform: signup?.platform ?? 'manual',
        race: player?.race ?? null,
        mmr: player?.mmr ?? null,
        selected: lobby.selected.some((id) => String(id) === playerId),
        takenBy: (playerId && taken.get(playerId)) || null,
        ...((playerId && results.get(playerId)) || stats()),
      };
    }

    // Before the sixth pick players only fill the seats in turn. The real split comes from the engine.
    const teams =
      selected.length === 6
        ? arrangeTeams(selected, lobby.order.map(String))
        : {
            teamA: selected.filter((_, i) => i % 2 === 0),
            teamB: selected.filter((_, i) => i % 2 === 1),
            manual: false,
          };
    return {
      id: lobby.id,
      number: lobby.number,
      round: own?.sequence,
      isNew: lobby.state === 'draft',
      map: describeMap(own),
      candidates: [
        ...[...extra].map((id) => candidate(id)),
        ...queue.map((row) => candidate(row.playerId ? String(row.playerId) : null, row)),
      ],
      teamA: describePlayers(teams.teamA, settings.ranks),
      teamB: describePlayers(teams.teamB, settings.ranks),
      balance: selected.length === 6 ? balance(winChance(teams.teamA, teams.teamB)) : null,
      manual: teams.manual,
    };
  }
}

// Every profile that can be added to the queue by hand. Already queued players stay on the list,
// so searching for them never suggests creating a second profile.
export async function readQueuePlayers(): Promise<QueuePlayer[]> {
  const { season, round } = await currentRound();
  const [players, accounts, results, queued] = await Promise.all([
    Player.find({ archivedAt: null }),
    Account.find(),
    season ? seasonStats(season._id) : new Map<string, ReturnType<typeof stats>>(),
    round ? Signup.find({ roundId: round._id, consumedAt: null }) : [],
  ]);
  const platforms = new Map(accounts.map((a) => [String(a.playerId), a.platform]));
  const taken = new Set(queued.map((row) => String(row.playerId)));

  return players
    .map((p) =>
      queuePlayerSchema.parse({
        id: p.id,
        nick: p.nick,
        platform: platforms.get(p.id) ?? 'manual',
        queued: taken.has(p.id),
        ...(results.get(p.id) ?? stats()),
      }),
    )
    .sort((a, b) => a.nick.localeCompare(b.nick, 'pl'));
}
