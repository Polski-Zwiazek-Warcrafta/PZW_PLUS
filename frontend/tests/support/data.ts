import { afterEach, beforeEach, vi } from 'vitest';
import type {
  AdminLobby,
  AdminLobbyCard,
  AdminPlayer,
  AdminSignup,
  AdminStanding,
  Candidate,
  LeagueMatch,
  SquadEditor,
  Stats,
} from '@pzw/shared';

export const id = (letter: string) => letter.repeat(24);

export const signup: AdminSignup = {
  id: id('a'),
  nick: 'Kobold91',
  platform: 'twitch',
  isNew: true,
  lobby: null,
  games: 0,
  winRatio: null,
  link: 'https://www.twitch.tv/kobold91',
  player: null,
};

function rated(nick: string, race: 'Orki' | 'Ludzie' = 'Orki') {
  return { id: id('e'), nick, race, rank: 'BM', mmr: 1650.4 };
}

export const card: AdminLobbyCard = {
  id: id('b'),
  number: 1,
  round: 2,
  paused: false,
  map: { id: id('c'), name: 'Feralas', image: '/api/lobby/rounds/1/map' },
  balance: { level: 'even', side: null },
  teamA: [rated('Ala'), rated('Bob'), rated('Cez')],
  teamB: [rated('Dan', 'Ludzie'), rated('Ewa'), rated('Fil')],
  points: { A: 3, B: 4, loss: -1 },
};

export function candidate(nick: string, data: Partial<Candidate> = {}): Candidate {
  return {
    signupId: id('a'),
    playerId: id('d'),
    nick,
    platform: 'twitch',
    race: 'Orki',
    mmr: 1500.4,
    selected: false,
    takenBy: null,
    games: 5,
    winRatio: 60,
    ...data,
  };
}

export const editor: SquadEditor = {
  id: id('b'),
  number: 1,
  round: 2,
  isNew: true,
  map: null,
  candidates: [candidate('Ala')],
  teamA: [],
  teamB: [],
  balance: null,
};

export const lobby: AdminLobby = {
  season: { name: 'Sezon 01', phase: 'league' },
  round: { sequence: 2, open: false, map: null },
  signups: [signup],
  lobbies: [],
  editor: null,
  chat: 'connected',
};

export const player: AdminPlayer = {
  id: id('d'),
  nick: 'Wiking',
  race: 'Orki',
  mmr: 1500.4,
  deviation: 100,
  accounts: [
    { id: id('9'), platform: 'twitch', handle: 'wiking', url: 'https://www.twitch.tv/wiking' },
  ],
};

export const standing: AdminStanding = {
  id: id('d'),
  nick: 'Wiking',
  race: 'Orki',
  place: 1,
  rank: 'BM',
  points: 12,
  wins: 2,
  losses: 1,
  form: [true, false, true],
  kind: 'MMR',
  mmr: 1650.4,
  deviation: 95,
};

export const match: LeagueMatch = {
  id: id('f'),
  number: 7,
  round: 2,
  lobby: 1,
  map: 'Gnoll Wood',
  date: '2026-12-31T12:00:00.000Z',
  winner: 'A',
  players: ['Ala', 'Bob', 'Cez', 'Dan', 'Ewa', 'Fil'].map((nick, i) => ({
    nick,
    race: 'Orki' as const,
    side: i < 3 ? ('A' as const) : ('B' as const),
    points: i < 3 ? 3 : -1,
    before: { mmr: 1500, deviation: 100 },
    after: { mmr: i < 3 ? 1507 : 1493, deviation: 98 },
  })),
};

export const stats: Stats = {
  season: 'Sezon 01',
  players: 3,
  matches: 4,
  top: 15,
  everyone: [
    { race: 'Ludzie', players: 1, winRatio: 48 },
    { race: 'Orki', players: 0, winRatio: null },
    { race: 'Nocne elfy', players: 2, winRatio: 55 },
  ],
  best: [{ race: 'Nocne elfy', players: 2, winRatio: 60 }],
  maps: [
    { name: 'Gnoll Wood', matches: 3 },
    { name: 'Feralas', matches: 1 },
  ],
  ranks: [
    { name: 'Blademaster', short: 'BM', players: 1 },
    { name: 'Peon', short: 'PE', players: 2 },
  ],
};

export const video = {
  id: 't-RDXl4Yxvg',
  title: 'Bedzie nerf w 2027?',
  date: '2026-12-31T13:20:48+00:00',
};

/** jsdom has no modal dialogs. */
export function useDialogs() {
  beforeEach(() => {
    Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
      value: vi.fn(),
      configurable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, 'showModal');
  });
}
