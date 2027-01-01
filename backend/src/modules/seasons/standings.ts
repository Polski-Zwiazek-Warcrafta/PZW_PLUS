import type { Settings, Archive } from '@pzw/shared';
type Entry = Omit<Archive[number]['ranking'][number], 'place' | 'rank'> & {
  mmr: number;
  id: string;
};

function games(row: Entry) {
  return row.wins + row.losses;
}

function tie(a: Entry, b: Entry) {
  return games(b) - games(a) || b.wins - a.wins || a.id.localeCompare(b.id);
}

/** Up to four best rated active players first, then everyone else by points. */
export function rankPlayers<T extends Entry>(rows: T[], minimumGames: number) {
  const top = rows
    .filter((row) => games(row) >= minimumGames)
    .sort((a, b) => b.mmr - a.mmr || b.points - a.points || tie(a, b))
    .slice(0, 4);
  const rest = rows
    .filter((row) => !top.includes(row))
    .sort((a, b) => b.points - a.points || b.mmr - a.mmr || tie(a, b));
  return [...top, ...rest].map((row, i) => ({
    row,
    place: i + 1,
    kind: i < top.length ? ('MMR' as const) : ('PKT' as const),
  }));
}

export function rankOf(mmr: number, ranks: Settings['ranks']) {
  return ranks.find((r) => mmr >= r.threshold);
}

export function freezeStandings(rows: Entry[], minimumGames: number, ranks: Settings['ranks']) {
  return rankPlayers(rows, minimumGames).map(({ row, place }) => ({
    place,
    playerId: row.id,
    nick: row.nick,
    race: row.race,
    points: row.points,
    wins: row.wins,
    losses: row.losses,
    rank: rankOf(row.mmr, ranks)?.name ?? '—',
  }));
}
