// Polish plural forms, e.g. 1 gra, 2 gry, 5 gier, 12 gier, 22 gry.
export function plural(count: number, one: string, few: string, many: string) {
  const unit = count % 10;
  const teen = count % 100 >= 12 && count % 100 <= 14;
  const form = count === 1 ? one : unit >= 2 && unit <= 4 && !teen ? few : many;
  return count + ' ' + form;
}

export const platforms = { twitch: 'Twitch', youtube: 'YouTube', manual: 'Ręcznie' } as const;

export function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function decimal(value: number, digits = 0) {
  return value.toLocaleString('pl-PL', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
    useGrouping: false,
  });
}

/** A change with its sign, e.g. +3 or −1. */
export function signed(value: number, digits = 0) {
  const text = decimal(Math.abs(value), digits);
  return (value > 0 ? '+' : value < 0 && Number(text.replace(',', '.')) ? '−' : '') + text;
}

export function moment(date: string) {
  return new Date(date).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' });
}

const rankPalette = [
  '#ff9595',
  '#ffad7c',
  '#ffcd77',
  '#b6e783',
  '#80d9ab',
  '#82bcff',
  '#91aaff',
  '#c1a1fc',
  '#dba7ff',
  '#ffacce',
];

/** Spreads the ten Figma colours over any number of ranks, from the highest one down. */
export function rankColor(index: number, count: number) {
  const last = rankPalette.length - 1;
  const position = (Math.max(0, index) * last) / Math.max(1, count - 1);
  const start = Math.floor(position);
  const share = Math.round((position - start) * 100);
  if (!share) return rankPalette[start]!;
  return `color-mix(in srgb, ${rankPalette[start + 1]} ${share}%, ${rankPalette[start]})`;
}
