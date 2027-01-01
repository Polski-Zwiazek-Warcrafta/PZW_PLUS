import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import {
  adminFinalsSchema,
  publicFinalsSchema,
  type AdminFinals,
  type FinalsTeamsInput,
  type PublicFinals,
  type Side,
} from '@pzw/shared';
import { get } from '../api/client';
import { watchLive } from '../live';
import { useAuth } from './auth';

const messages: Record<string, string> = {
  no_finals: 'Finały nie są już otwarte. Widok został odświeżony.',
  no_teams: 'Najpierw ułóż drużyny.',
  final_order: 'Wpisuj gry finału po kolei.',
  missing_match: 'Tego meczu już nie ma. Widok został odświeżony.',
  missing_map: 'Tej mapy już nie ma. Wybierz inną.',
  missing_player: 'Jednego z graczy już nie ma. Wybierz go ponownie.',
  invalid_input: 'Sprawdź nazwy i składy drużyn.',
};

export const useFinals = defineStore('finals', () => {
  const auth = useAuth();
  const state = ref<PublicFinals | AdminFinals | null>(null);
  const failed = ref(false);
  const pending = ref(false);
  const error = ref('');
  let active = false;
  let version = 0;
  // A change announced while an own one is being saved is read right after it.
  let missed = false;
  let stop: (() => void) | undefined;

  async function load() {
    if (pending.value) {
      missed = true;
      return;
    }
    missed = false;
    const current = ++version;
    try {
      const data = auth.authenticated
        ? await auth.adminRequest('finals', adminFinalsSchema)
        : await get('finals', publicFinalsSchema);
      if (current !== version) return;
      state.value = data;
      failed.value = false;
    } catch {
      if (current === version) failed.value = true;
    }
  }

  // Answers with the reason of a refusal, or with an empty text after a saved change.
  async function change(path: string, method: string, body?: object) {
    if (pending.value) return 'pending';
    pending.value = true;
    error.value = '';
    version++;
    let reason = '';
    try {
      state.value = await auth.adminRequest('finals' + path, adminFinalsSchema, body, method);
      failed.value = false;
    } catch (e) {
      reason = e instanceof Error ? e.message : 'Unavailable';
      if (reason !== 'later_results') {
        error.value = messages[reason] ?? 'Nie udało się zapisać zmian. Spróbuj ponownie.';
      }
    } finally {
      pending.value = false;
    }
    if (reason || missed) void load();
    return reason;
  }

  // The streamer and the players get different data.
  watch(
    () => auth.authenticated,
    () => {
      version++;
      state.value = null;
      error.value = '';
      if (active) void load();
    },
  );

  function connect() {
    active = true;
    error.value = '';
    void load();
    stop?.();
    stop = watchLive(load);
  }

  function disconnect() {
    active = false;
    stop?.();
  }

  return {
    state,
    failed,
    pending,
    error,
    load,
    connect,
    disconnect,
    saveTeams: (input: FinalsTeamsInput) => change('/teams', 'PUT', input),
    setWinner: (id: string, winner: Side | null, discard = false) =>
      change('/matches/' + id + '/winner', 'PUT', { winner, discard }),
    setMap: (id: string, map: string | null) => change('/matches/' + id + '/map', 'PUT', { map }),
  };
});
