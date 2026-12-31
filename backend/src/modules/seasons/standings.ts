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

export function freezeStandings(rows: Entry[], minimumGames: number, ranks: Settings['ranks']) {
  const top = rows
    .filter((row) => games(row) >= minimumGames)
    .sort((a, b) => b.mmr - a.mmr || b.points - a.points || tie(a, b))
    .slice(0, 4);
  const rest = rows
    .filter((row) => !top.includes(row))
    .sort((a, b) => b.points - a.points || b.mmr - a.mmr || tie(a, b));
  return [...top, ...rest].map(({ nick, race, points, wins, losses, mmr }, i) => ({
    place: i + 1,
    nick,
    race,
    points,
    wins,
    losses,
    rank: ranks.find((r) => mmr >= r.threshold)?.name ?? '—',
  }));
}
