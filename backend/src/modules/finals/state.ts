import {
  adminFinalsSchema,
  type AdminFinals,
  type FinalsResultInput,
  type FinalsTeamsInput,
} from '@pzw/shared';
import { commit, put } from '../../db/journal.js';
import { Refusal } from '../../middleware/change.js';
import { Tournament } from '../league/models.js';
import { LeagueMap } from '../maps/router.js';
import { Player, Season } from '../seasons/router.js';
import {
  countScore,
  createBracket,
  decide,
  findGame,
  readChampion,
  readStandings,
  type Bracket,
  type Game,
} from './engine.js';

type TournamentDoc = NonNullable<Awaited<ReturnType<typeof Tournament.findOne>>>;

function readBracket(row: TournamentDoc): Bracket {
  const { rounds, final } = row.toObject();
  return { rounds, final } as Bracket;
}

async function activeFinals() {
  const season = await Season.findOne({ phase: 'finals' });
  if (!season) throw new Refusal(409, 'no_finals');
  return season;
}

async function activeTournament() {
  const season = await activeFinals();
  const tournament = await Tournament.findOne({ seasonId: season._id });
  if (!tournament) throw new Refusal(409, 'no_teams');
  return tournament;
}

/** Names and players may change at any time, results stay with the team. */
export async function saveTeams({ teams }: FinalsTeamsInput) {
  const season = await activeFinals();
  if (teams.length * 3 !== season.finalists) throw new Refusal(400, 'invalid_teams');
  const ids = teams.flatMap((team) => team.players);
  if ((await Player.countDocuments({ _id: { $in: ids }, archivedAt: null })) !== ids.length) {
    throw new Refusal(404, 'missing_player');
  }

  const tournament =
    (await Tournament.findOne({ seasonId: season._id })) ??
    new Tournament({ seasonId: season._id, ...createBracket(teams.length) });
  tournament.set('teams', teams);
  await commit([await put(tournament)]);
}

export async function saveResult(id: string, { winner, discard }: FinalsResultInput) {
  const tournament = await activeTournament();
  const bracket = readBracket(tournament);
  if (!findGame(bracket, id)) throw new Refusal(404, 'missing_match');
  const result = decide(bracket, id, winner);
  if (!result) throw new Refusal(409, 'final_order');
  if (result.lost && !discard) throw new Refusal(409, 'later_results');
  tournament.set(result.bracket);
  await commit([await put(tournament)]);
}

/** Sets or clears the map of one game. The match keeps the name after changes in the library. */
export async function saveMap(id: string, mapId: string | null) {
  const tournament = await activeTournament();
  const bracket = readBracket(tournament);
  const match = findGame(bracket, id);
  if (!match) throw new Refusal(404, 'missing_match');
  const map = mapId ? await LeagueMap.findOne({ _id: mapId, archivedAt: null }, 'name') : null;
  if (mapId && !map) throw new Refusal(404, 'missing_map');
  match.map = map && { mapId: map._id, name: map.name };
  tournament.set(bracket);
  await commit([await put(tournament)]);
}

/** The result for the archive, or null until somebody wins the best of five. */
export async function readResult(seasonId: string) {
  const tournament = await Tournament.findOne({ seasonId });
  const final = tournament ? readBracket(tournament).final : [];
  const side = readChampion(final);
  if (!tournament || !side) return null;
  const team = tournament.teams[side === 'A' ? final[0]!.a : final[0]!.b]!;
  const players = await Player.find({ _id: { $in: team.players } });
  const score = countScore(final);
  return {
    team: team.name,
    players: team.players.map((id) => players.find((p) => p.id === String(id))?.nick ?? '—'),
    losses: score[side === 'A' ? 'B' : 'A'],
  };
}

function describe({ _id, a, b, winner, map }: Game) {
  return { id: String(_id), a, b, winner: winner ?? null, map: map?.name ?? null };
}

/** The running season, or the last closed one until the next season starts. */
export async function readFinals(): Promise<AdminFinals> {
  const season =
    (await Season.findOne({ phase: { $in: ['league', 'finals'] } })) ??
    (await Season.findOne({ phase: 'closed' }).sort({ updatedAt: -1 }));
  const empty = { teams: [], standings: [], rounds: [], final: [], score: null, champion: null };
  if (!season) {
    return {
      ...empty,
      season: null,
      phase: null,
      seasonId: null,
      finalists: 0,
      candidates: [],
      maps: [],
    };
  }

  const [players, tournament, maps] = await Promise.all([
    Player.find(),
    Tournament.findOne({ seasonId: season._id }),
    season.phase === 'finals' ? LeagueMap.find({ archivedAt: null }, 'name') : [],
  ]);
  const byId = new Map(players.map((p) => [p.id as string, p]));
  const places = new Map(
    (season.ranking ?? []).map((row) => [String(row.playerId), row.place] as const),
  );
  const head = {
    season: season.name,
    phase: season.phase,
    seasonId: season.id,
    finalists: season.finalists,
    candidates:
      season.phase === 'finals'
        ? players
            .filter((p) => !p.archivedAt)
            .map((p) => ({ id: p.id, nick: p.nick, race: p.race, place: places.get(p.id) ?? null }))
            .sort(
              (a, b) =>
                (a.place ?? Infinity) - (b.place ?? Infinity) || a.nick.localeCompare(b.nick, 'pl'),
            )
        : [],
    maps: maps
      .map((map) => ({ id: map.id, name: map.name }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pl')),
  };
  if (!tournament) return adminFinalsSchema.parse({ ...empty, ...head });

  const bracket = readBracket(tournament);
  const side = readChampion(bracket.final);
  const first = bracket.final[0];
  return adminFinalsSchema.parse({
    ...head,
    teams: tournament.teams.map((team) => ({
      name: team.name,
      players: team.players.map((id) => {
        const player = byId.get(String(id));
        return { id: String(id), nick: player?.nick ?? '—', race: player?.race ?? 'Random' };
      }),
    })),
    standings: readStandings(bracket),
    rounds: bracket.rounds.map((round) => ({
      teams: round.teams,
      slots: round.slots,
      matches: round.matches.map(describe),
    })),
    final: bracket.final.map(describe),
    score: first ? countScore(bracket.final) : null,
    champion: side && first ? (side === 'A' ? first.a : first.b) : null,
  });
}
