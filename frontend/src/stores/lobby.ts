import { defineStore } from 'pinia';
import { computed, ref, watch } from 'vue';
import {
  adminLobbySchema,
  publicLobbySchema,
  queuePlayerSchema,
  wheelMapSchema,
  type AdminLobby,
  type AdminLobbyCard,
  type PlayerInput,
  type PublicLobbyCard,
  type Side,
  type SignupInput,
} from '@pzw/shared';
import { get } from '../api/client';
import { watchLive } from '../live';
import { useAuth } from './auth';

const messages: Record<string, string> = {
  conflict: 'Lista zmieniła się w międzyczasie. Sprawdź ją i spróbuj ponownie.',
  listening: 'Najpierw zakończ zapisy.',
  no_league_season: 'Zapisy wymagają sezonu w fazie ligi.',
  invalid_input: 'Sprawdź dane gracza.',
  editing: 'Najpierw dokończ lub anuluj wybór graczy.',
  stale_lobby: 'Lobby zmieniło się w międzyczasie. Sprawdź je i spróbuj ponownie.',
  missing_lobby: 'Tego lobby już nie ma. Lista została odświeżona.',
  missing_signup: 'Tego zgłoszenia już nie ma. Lista została odświeżona.',
  missing_player: 'Tego gracza już nie ma. Lista została odświeżona.',
  full: 'Skład ma już sześć osób.',
  incomplete: 'Wybierz sześć osób.',
  taken: 'Ta osoba jest już w innym lobby.',
  not_queued: 'Tej osoby nie ma już na liście zgłoszeń.',
  no_round: 'Najpierw przeprowadź zapisy.',
  no_maps: 'Dodaj pierwszą mapę w zakładce Mapy.',
  missing_map: 'Najpierw wylosuj mapę.',
  paused: 'Najpierw zmień skład lub zaakceptuj przewagę.',
};
// Players see the same lobbies without ratings and points.
export type LobbyView = Omit<AdminLobby, 'lobbies'> & {
  lobbies: (PublicLobbyCard | AdminLobbyCard)[];
};

export const useLobby = defineStore('lobby', () => {
  const auth = useAuth();
  const state = ref<LobbyView | null>(null);
  const failed = ref(false);
  const pending = ref(false);
  const error = ref('');
  const active = ref(false);
  let version = 0;
  // A change announced while an own one is being saved is read right after it.
  let missed = false;
  let stop: (() => void) | undefined;

  // The panel is locked only on the lobby page, so the way back to it is never blocked.
  const locked = computed(
    () => active.value && auth.authenticated && state.value?.round?.open === true,
  );

  async function fetchLobby(): Promise<LobbyView> {
    if (auth.authenticated) return auth.adminRequest('lobby', adminLobbySchema);
    const data = await get('lobby', publicLobbySchema);
    return {
      ...data,
      signups: data.signups.map((row) => ({ ...row, link: null, player: null })),
      editor: null,
      chat: 'off',
      youtube: 'off',
    };
  }

  async function load() {
    if (pending.value) {
      missed = true;
      return;
    }
    missed = false;
    const current = ++version;
    try {
      const data = await fetchLobby();
      if (current !== version) return;
      state.value = data;
      failed.value = false;
    } catch {
      if (current === version) failed.value = true;
    }
  }

  async function change(path: string, method: string, body?: object) {
    if (pending.value) return false;
    pending.value = true;
    error.value = '';
    version++;
    try {
      state.value = await auth.adminRequest('lobby' + path, adminLobbySchema, body, method);
      failed.value = false;
      return true;
    } catch (e) {
      error.value =
        messages[e instanceof Error ? e.message : ''] ??
        'Nie udało się zapisać zmian. Spróbuj ponownie.';
      return false;
    } finally {
      pending.value = false;
      if (error.value || missed) void load();
    }
  }

  let selecting = Promise.resolve(true);

  // Quick clicks on several players are saved one after another, so none of them gets lost.
  function select(id: string, playerId: string, selected: boolean) {
    selecting = selecting.then(() =>
      change('/lobbies/' + id + '/selection', 'PUT', { playerId, selected }),
    );

    return selecting;
  }

  function arrange(id: string, order: string[] | null) {
    return change('/lobbies/' + id + '/order', 'PUT', { order });
  }

  // Never keep ratings from the panel after the session ends.
  watch(
    () => auth.authenticated,
    () => {
      version++;
      state.value = null;
      error.value = '';
      if (active.value) void load();
    },
  );

  function connect() {
    active.value = true;
    error.value = '';
    void load();
    stop?.();
    stop = watchLive(load, ['lobby', 'league']);
  }

  function disconnect() {
    active.value = false;
    stop?.();
  }

  return {
    state,
    failed,
    pending,
    error,
    locked,
    load,
    connect,
    disconnect,
    start: () => change('/start', 'POST'),
    close: () => change('/close', 'POST'),
    add: (input: SignupInput) => change('/signups', 'POST', input),
    savePlayer: (id: string, input: PlayerInput) =>
      change('/signups/' + id + '/player', 'PUT', input),
    link: (id: string, playerId: string) => change('/signups/' + id + '/link', 'PUT', { playerId }),
    remove: (id: string) => change('/signups/' + id, 'DELETE'),
    reset: () => change('/signups', 'DELETE'),
    draw: () => change('/wheel', 'POST'),
    refillWheel: () => change('/wheel', 'DELETE'),
    wheel: () => auth.adminRequest('lobby/wheel', wheelMapSchema.array()),
    addLobby: () => change('/lobbies', 'POST'),
    select,
    arrange,
    approve: (id: string, accept: boolean) =>
      change('/lobbies/' + id + '/approve', 'POST', { accept }),
    edit: (id: string) => change('/lobbies/' + id + '/edit', 'POST'),
    cancelEdit: (id: string) => change('/lobbies/' + id + '/edit', 'DELETE'),
    accept: (id: string) => change('/lobbies/' + id + '/accept', 'POST'),
    win: (id: string, winner: Side) => change('/lobbies/' + id + '/result', 'POST', { winner }),
    removeLobby: (id: string) => change('/lobbies/' + id, 'DELETE'),
    players: () => auth.adminRequest('lobby/players', queuePlayerSchema.array()),
  };
});
