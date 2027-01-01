import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import {
  activeSeasonSchema,
  adminPlayerSchema,
  adminRankingSchema,
  adminTiersSchema,
  channelSchema,
  leagueMapSchema,
  matchListSchema,
  playerChangeSchema,
  seasonPanelSchema,
  sessionSchema,
  settingsSchema,
  successSchema,
  type CreateSeason,
  type Credentials,
  type MapInput,
  type PlayerInput,
  type SeasonAction,
  type Session,
  type Settings,
  type Side,
  type ChatPlatform,
} from '@pzw/shared';

// Refusals the screens explain. Any other conflict means that the data changed in the meantime.
const reasons = new Set([
  'active_lobbies',
  'editing',
  'final_order',
  'full',
  'has_matches',
  'in_finals',
  'incomplete',
  'later_results',
  'listening',
  'missing_account',
  'missing_lobby',
  'missing_map',
  'missing_match',
  'missing_player',
  'missing_signup',
  'no_finals',
  'no_league_season',
  'no_maps',
  'no_round',
  'no_teams',
  'not_queued',
  'paused',
  'stale_lobby',
  'stale_match',
  'taken',
  'unfinished_finals',
]);

async function authRequest(path: string, credentials?: Credentials) {
  return fetch('/api/auth/' + path, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'X-PZW': '1', 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials ?? {}),
    signal: AbortSignal.timeout(8000),
  });
}

export const useAuth = defineStore('auth', () => {
  const session = ref<Session | null>(null);
  const authenticated = computed(() => !!session.value);
  const error = ref('');
  const pending = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let restoring: Promise<void> | undefined;
  let revision = 0;

  function apply(value: Session | null) {
    revision++;
    clearTimeout(timer);
    session.value = value;
    if (value) timer = setTimeout(() => apply(null), Math.max(0, value.expiresAt - Date.now()));
  }

  function restore() {
    if (restoring) return restoring;
    if (pending.value) return Promise.resolve();
    const version = revision;

    restoring = (async () => {
      try {
        const response = await authRequest('session');
        const data = response.ok ? sessionSchema.parse(await response.json()) : null;
        if (version === revision) apply(data);
      } catch {
        if (version === revision) apply(null);
      } finally {
        restoring = undefined;
      }
    })();

    return restoring;
  }

  async function login(credentials: Credentials) {
    if (pending.value) return false;
    pending.value = true;
    error.value = '';
    revision++;
    try {
      const response = await authRequest('login', credentials);
      if (!response.ok) {
        error.value =
          response.status === 429
            ? 'Za dużo prób. Spróbuj ponownie za minutę.'
            : response.status === 401
              ? 'Nieprawidłowy login lub hasło.'
              : 'Logowanie niedostępne. Spróbuj ponownie.';
        return false;
      }
      apply(sessionSchema.parse(await response.json()));
      return true;
    } catch {
      error.value = 'Nie udało się połączyć z serwerem.';
      return false;
    } finally {
      pending.value = false;
    }
  }

  async function logout() {
    if (pending.value) return;
    pending.value = true;
    error.value = '';
    revision++;
    try {
      const response = await authRequest('logout');
      if (!response.ok) throw new Error();
      apply(null);
    } catch {
      error.value = 'Nie udało się wylogować. Spróbuj ponownie.';
    } finally {
      pending.value = false;
    }
  }

  async function adminRequest<T>(
    path: string,
    schema: { parse: (input: unknown) => T },
    body?: object,
    method = body ? 'POST' : 'GET',
  ): Promise<T> {
    const token = session.value?.token;
    if (!token) throw new Error('Unauthorized');
    const response = await fetch('/api/admin/' + path, {
      headers: {
        Authorization: 'Bearer ' + token,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      method,
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 401 && session.value?.token === token) apply(null);
    if (response.status === 409 || response.status === 404) {
      const reason = await response.json().catch(() => null);
      if (reasons.has(reason?.error)) throw new Error(reason.error);
    }
    if (response.status === 409) {
      throw new Error(path === 'seasons' ? 'active_season' : 'conflict');
    }
    if (response.status === 400)
      throw new Error(path === 'seasons' ? 'invalid_season' : 'invalid_input');
    if (!response.ok || session.value?.token !== token) throw new Error('Unavailable');
    return schema.parse(await response.json());
  }

  function seasonPanel() {
    return adminRequest('seasons', seasonPanelSchema);
  }

  function startSeason(data: CreateSeason) {
    return adminRequest('seasons', activeSeasonSchema, data);
  }

  function setWinner(id: string, winner: Side | null) {
    return adminRequest(
      'matches/' + id + '/winner',
      matchListSchema,
      winner ? { winner } : undefined,
      winner ? 'PUT' : 'DELETE',
    );
  }

  return {
    adminRequest,
    settings: () => adminRequest('settings', settingsSchema),
    saveSettings: (data: Settings) => adminRequest('settings', settingsSchema, data),
    changeSeason: (id: string, data: SeasonAction) =>
      adminRequest('seasons/' + id, successSchema, data),
    tiers: () => adminRequest('tiers', adminTiersSchema),
    maps: () => adminRequest('maps', leagueMapSchema.array()),
    saveMap: (data: MapInput, id?: string) =>
      adminRequest(id ? 'maps/' + id : 'maps', leagueMapSchema, data, id ? 'PUT' : 'POST'),
    removeMap: (id: string) => adminRequest('maps/' + id, successSchema, undefined, 'DELETE'),
    seasonPanel,
    startSeason,
    integrations: () => adminRequest('integrations', channelSchema.array()),
    connectChannel: (platform: ChatPlatform, channel: string) =>
      adminRequest('integrations/' + platform, channelSchema.array(), { channel }, 'PUT'),
    disconnectChannel: (platform: ChatPlatform) =>
      adminRequest('integrations/' + platform, channelSchema.array(), undefined, 'DELETE'),
    ranking: () => adminRequest('ranking', adminRankingSchema),
    matches: () => adminRequest('matches', matchListSchema),
    setWinner,
    removeMatch: (id: string) =>
      adminRequest('matches/' + id, matchListSchema, undefined, 'DELETE'),
    players: () => adminRequest('players', adminPlayerSchema.array()),
    savePlayer: (data: PlayerInput, id?: string) =>
      adminRequest(
        id ? 'players/' + id : 'players',
        adminPlayerSchema.array(),
        data,
        id ? 'PUT' : 'POST',
      ),
    removePlayer: (id: string) =>
      adminRequest('players/' + id, adminPlayerSchema.array(), undefined, 'DELETE'),
    unlinkAccount: (id: string, account: string) =>
      adminRequest(
        'players/' + id + '/accounts/' + account,
        adminPlayerSchema.array(),
        undefined,
        'DELETE',
      ),
    playerChanges: (id: string) =>
      adminRequest('players/' + id + '/changes', playerChangeSchema.array()),
    session,
    authenticated,
    pending,
    error,
    restore,
    login,
    logout,
  };
});
