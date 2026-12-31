import { once } from 'node:events';
import { Types } from 'mongoose';
import { afterAll, beforeAll } from 'vitest';
import type { AdminLobby, PlayerInput } from '@pzw/shared';
import { createApp } from '../../src/app.js';
import { Signup } from '../../src/modules/league/models.js';
import { Player, Season } from '../../src/modules/seasons/router.js';
import { LeagueMap } from '../../src/modules/maps/router.js';
import { useMemory } from './memory.js';

const credentials = { login: 'demo', password: 'fake' };

/** Starts the real API on the in-memory storage, with a signed-in streamer. */
export function useApi() {
  const connection = { ready: true };
  const server = createApp(() => connection.ready, credentials);
  let base = '';
  let headers: Record<string, string> = {};
  useMemory();

  beforeAll(async () => {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('address');
    base = 'http://127.0.0.1:' + address.port + '/api';
    const response = await fetch(base + '/auth/login', {
      method: 'POST',
      headers: { 'x-pzw': '1', 'content-type': 'application/json' },
      body: JSON.stringify(credentials),
    });
    headers = {
      cookie: response.headers.get('set-cookie')!.split(';')[0]!,
      authorization: 'Bearer ' + ((await response.json()) as { token: string }).token,
      'content-type': 'application/json',
    };
  });

  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  async function send(path: string, method = 'GET', body?: object, signedIn = true) {
    const response = await fetch(base + path, {
      method,
      headers: signedIn ? headers : {},
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await response.text();
    const json = response.headers.get('content-type')?.includes('json');
    return { status: response.status, text, body: json ? JSON.parse(text) : undefined, response };
  }

  return {
    connection,
    visit: (path: string, method = 'GET') => send(path, method, undefined, false),
    admin: (path: string, method?: string, body?: object) => send('/admin' + path, method, body),
    // Fails the test at the place where an expected success did not happen.
    async change(path: string, method = 'POST', body?: object): Promise<AdminLobby> {
      const result = await send('/admin/lobby' + path, method, body);
      if (result.status !== 200) throw new Error(path + ': ' + result.status + ' ' + result.text);
      return result.body;
    },
  };
}

export function createSeason(data: object = {}) {
  return Season.create({ name: 'Sezon 01', phase: 'league', minimumGames: 2, ...data });
}

export function createMaps(...names: string[]) {
  return Promise.all(names.map((name) => LeagueMap.create({ name })));
}

export function createPlayers(count: number, data: Partial<PlayerInput> = {}) {
  return Promise.all(
    Array.from({ length: count }, (_, i) =>
      Player.create({ nick: 'P' + (i + 1), race: 'Orki', mmr: 1500, deviation: 100, ...data }),
    ),
  );
}

export function signUp(roundId: Types.ObjectId, players: { _id: Types.ObjectId; nick: string }[]) {
  return Promise.all(
    players.map((p) =>
      Signup.create({ roundId, playerId: p._id, platform: 'manual', nick: p.nick }),
    ),
  );
}
