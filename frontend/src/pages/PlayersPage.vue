<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { AdminPlayer } from '@pzw/shared';
import { seasonName } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import { decimal, platforms, plural } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import BaseTable from '../components/base/BaseTable.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import PageHead from '../components/shared/PageHead.vue';
import PlayerEditor from '../components/shared/PlayerEditor.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
import Toast from '../components/shared/Toast.vue';

const auth = useAuth();
const players = ref<AdminPlayer[]>();
const season = ref('');
const failed = ref(false);
const search = ref('');
const notice = ref('');
const edited = ref<{ profile: AdminPlayer | null }>();
const target = ref<AdminPlayer>();
const removing = ref(false);
const error = ref('');
const messages: Record<string, string> = {
  has_matches:
    'Ten gracz ma mecze w obecnym sezonie. Najpierw usuń je w zakładce Mecze, a potem spróbuj ponownie.',
  in_finals: 'Ten gracz jest w drużynie finałowej. Najpierw zmień skład w zakładce Finały.',
  listening: 'Najpierw zakończ zapisy w zakładce Lobby.',
  missing_player: 'Tego gracza już nie ma. Odśwież stronę.',
  taken: 'Ten gracz jest teraz w lobby. Najpierw zmień skład albo usuń lobby.',
};
const sorted = ref<{ name: string; descending: boolean }>();
const columns: Record<string, (player: AdminPlayer) => string | number> = {
  Nick: (player) => player.nick,
  Rasa: (player) => player.race,
  MMR: (player) => player.mmr,
  Dewiacja: (player) => player.deviation,
  Konto: (player) => describe(player.accounts),
};
const rows = computed(() => {
  const text = search.value.trim().toLowerCase();
  const found = (players.value ?? []).filter((player) =>
    [player.nick, ...player.accounts.map((account) => account.handle)].some((value) =>
      value.toLowerCase().includes(text),
    ),
  );
  if (!sorted.value) return found;
  const read = columns[sorted.value.name]!;
  const sign = sorted.value.descending ? -1 : 1;
  return found.sort((a, b) => sign * compare(read(a), read(b)) || compare(a.nick, b.nick));
});

function compare(a: string | number, b: string | number) {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'pl', { numeric: true });
}

// The first click shows the highest ratings or the beginning of the alphabet.
function sort(name: string) {
  const same = sorted.value?.name === name;
  const ratings = name === 'MMR' || name === 'Dewiacja';
  sorted.value = { name, descending: same ? !sorted.value!.descending : ratings };
}

// Two accounts on one platform are shown as "Twitch ×2".
function describe(accounts: AdminPlayer['accounts']) {
  const names = accounts.map((row) => platforms[row.platform]);
  return (
    [...new Set(names)]
      .map((name) => {
        const count = names.filter((other) => other === name).length;
        return count > 1 ? name + ' ×' + count : name;
      })
      .join(', ') || '—'
  );
}

async function load() {
  failed.value = false;
  try {
    players.value = await auth.players();
  } catch {
    failed.value = true;
  }
}

useLive(load);

onMounted(async () => {
  void load();
  season.value = await seasonName();
});

async function remove() {
  if (!target.value || removing.value) return;
  removing.value = true;
  error.value = '';
  try {
    players.value = await auth.removePlayer(target.value.id);
    target.value = undefined;
    notice.value = 'Gracz usunięty';
  } catch (e) {
    error.value =
      messages[e instanceof Error ? e.message : ''] ??
      'Nie udało się usunąć gracza. Spróbuj ponownie.';
  } finally {
    removing.value = false;
  }
}

function saved(list: AdminPlayer[]) {
  notice.value = edited.value?.profile ? 'Zmiany zapisane' : 'Gracz dodany';
  players.value = list;
  edited.value = undefined;
}
</script>
<template>
  <PageHead title="Gracze" :season="season">
    {{
      players ? plural(players.length, 'zawodnik', 'zawodników', 'zawodników') + '　/　' : ''
    }}Profile i konta
    <template #actions>
      <BaseButton
        class="add"
        tone="primary"
        :disabled="!players"
        @click="edited = { profile: null }"
        >+ Dodaj gracza</BaseButton
      >
    </template>
  </PageHead>
  <section v-if="failed && !players">
    <p role="alert">Nie udało się pobrać zawodników.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!players" role="status">Ładowanie zawodników…</section>
  <section v-else-if="!players.length">
    <h2>Lista jest pusta</h2>
    <p>Gracze pojawią się tutaj po dodaniu ze zgłoszeń w zakładce Lobby.</p>
  </section>
  <section v-else class="players">
    <header>
      <h2>Zawodnicy</h2>
      <input
        v-model="search"
        type="search"
        aria-label="Szukaj gracza"
        placeholder="Szukaj gracza…"
      />
    </header>
    <BaseTable
      :headers="[...Object.keys(columns), 'Profil']"
      :sortable="Object.keys(columns)"
      :sorted="sorted"
      @sort="sort"
    >
      <tr v-for="player in rows" :key="player.id">
        <td>
          <b>{{ player.nick }}</b>
        </td>
        <td><RaceBadge :race="player.race" /></td>
        <td>{{ decimal(player.mmr) }}</td>
        <td>{{ decimal(player.deviation) }}</td>
        <td class="account">
          {{ describe(player.accounts) }}
        </td>
        <td>
          <button
            class="edit"
            :aria-label="'Edytuj gracza ' + player.nick"
            @click="edited = { profile: player }"
          >
            Edytuj
          </button>
          <button
            class="remove"
            :aria-label="'Usuń gracza ' + player.nick"
            @click="
              error = '';
              target = player;
            "
          >
            Usuń
          </button>
        </td>
      </tr>
      <tr v-if="!rows.length">
        <td colspan="6">Brak wyników</td>
      </tr>
    </BaseTable>
  </section>
  <PlayerEditor
    v-if="edited"
    :profile="edited.profile"
    @close="edited = undefined"
    @saved="saved"
    @changed="(list) => (players = list)"
  />
  <ConfirmDialog
    v-if="target"
    class="panel-dialog"
    title="Usunąć gracza?"
    action="Usuń gracza"
    :busy="removing"
    @close="!removing && (target = undefined)"
    @confirm="remove"
  >
    <h3>{{ target.nick }}</h3>
    <p>
      Zniknie z listy graczy, tier listy i zgłoszeń, a jego konta z czatu zostaną odpięte. Tego nie
      można cofnąć.
    </p>
    <p class="mt-3">Rankingi z poprzednich sezonów pozostaną bez zmian.</p>
    <p v-if="error" class="mt-3 error" role="alert">{{ error }}</p>
  </ConfirmDialog>
  <Toast v-if="notice && !edited && !target" @close="notice = ''">{{ notice }}</Toast>
</template>
<style scoped>
.add {
  width: 249px;
  height: 46px;
  padding: 0 12px;
}
.players > header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.players h2 {
  margin: 0;
}
.players input:not([type='checkbox']) {
  width: min(291px, 100%);
  height: 46px;
  margin: 0;
  padding: 0 16px;
}
td {
  height: 61px;
}
.account {
  color: #a4acbf;
}
.edit,
.remove {
  width: 110px;
  height: 32px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.remove {
  width: 76px;
  margin-left: 8px;
  background: #4a1a27;
  color: #ffa5b4;
}
.error {
  color: #ff9595;
}
.edit:hover,
.remove:hover {
  filter: brightness(1.25);
}
</style>
