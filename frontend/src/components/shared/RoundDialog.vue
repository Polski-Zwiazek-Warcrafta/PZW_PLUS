<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { FinalsGame, Side, WheelMap } from '@pzw/shared';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseTable from '../base/BaseTable.vue';

// Results of the group, one tie-break round or the best of five. Only the streamer can change them.
const props = defineProps<{
  title: string;
  description: string;
  teams: string[];
  matches: FinalsGame[];
  // Games of one series follow each other, so only the next one can get a result.
  series?: boolean;
  editable?: boolean;
  // Maps to choose from, only for the streamer.
  maps?: WheelMap[] | undefined;
  next?: string;
  busy?: boolean;
  error?: string;
  // Id of the game whose correction would remove later results.
  warning?: string;
}>();
const emit = defineEmits<{
  close: [];
  next: [];
  map: [id: string, map: string | null];
  save: [id: string, winner: Side | null, discard: boolean];
}>();
const edited = ref('');
const choice = ref<Side | null>(null);
// The chosen map stays selected until the server answers.
const picked = ref({ id: '', map: '' });
const headers = computed(() => [
  props.series ? 'Gra' : 'Spotkanie',
  'Mapa',
  'Wynik',
  ...(props.editable ? [''] : []),
]);
const upcoming = computed(() => props.matches.find((match) => !match.winner)?.id);

const decided = computed(() => {
  const wins = (side: Side) => props.matches.filter((match) => match.winner === side).length;

  return !!props.series && (wins('A') === 3 || wins('B') === 3);
});

function playable(match: FinalsGame) {
  return !!match.winner || !props.series || (match.id === upcoming.value && !decided.value);
}

function result(match: FinalsGame) {
  if (!match.winner) return '—';
  if (props.series) return props.teams[match.winner === 'A' ? match.a : match.b];
  return match.winner === 'A' ? '1 : 0' : '0 : 1';
}

// A map removed from the library stays selected under its own name.
function removed(match: FinalsGame) {
  return !!match.map && !props.maps?.some((map) => map.name === match.map);
}

function selected(match: FinalsGame) {
  if (props.busy && picked.value.id === match.id) return picked.value.map;
  return props.maps?.find((map) => map.name === match.map)?.id ?? match.map ?? '';
}

function pick(id: string, map: string) {
  picked.value = { id, map };
  emit('map', id, map || null);
}

function save(id: string, winner: Side | null, discard = false) {
  if (props.busy) return;
  choice.value = winner;
  emit('save', id, winner, discard);
}

// A saved result closes its row, a refused one stays open.
watch(
  () => props.matches,
  (matches, old) => {
    const now = matches.find((match) => match.id === edited.value);
    const before = old.find((match) => match.id === edited.value);
    if (!now || now.winner !== before?.winner) edited.value = '';
  },
);
</script>
<template>
  <BaseDialog
    class="panel-dialog round-dialog"
    :class="{ editable }"
    :title="title"
    @close="!busy && emit('close')"
  >
    <p>{{ description }}</p>
    <BaseTable :headers="headers">
      <template v-for="(match, i) in matches" :key="match.id">
        <tr>
          <td>
            <b>{{ series ? i + 1 : teams[match.a] + '　/　' + teams[match.b] }}</b>
          </td>
          <td class="map">
            <select
              v-if="editable && (match.winner || !decided)"
              :class="{ empty: !selected(match) }"
              :value="selected(match)"
              :disabled="busy"
              :aria-label="'Mapa, mecz ' + (i + 1)"
              @change="pick(match.id, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">Wybierz mapę</option>
              <option v-if="removed(match)" :value="match.map" disabled>{{ match.map }}</option>
              <option v-for="map in maps" :key="map.id" :value="map.id">{{ map.name }}</option>
            </select>
            <template v-else>{{ match.map ?? '—' }}</template>
          </td>
          <td>{{ result(match) }}</td>
          <td v-if="editable" class="tools">
            <button
              v-if="playable(match)"
              type="button"
              :disabled="busy"
              :aria-expanded="edited === match.id"
              :aria-label="(match.winner ? 'Popraw' : 'Wpisz') + ' wynik, mecz ' + (i + 1)"
              @click="edited = edited === match.id ? '' : match.id"
            >
              {{ match.winner ? 'Popraw' : 'Wpisz wynik' }}
            </button>
          </td>
        </tr>
        <tr v-if="editable && edited === match.id" class="choice">
          <td :colspan="headers.length">
            <div v-if="warning === match.id" role="alert">
              <span>Ta zmiana usunie późniejsze wyniki, które z niej wynikają.</span>
              <BaseButton tone="danger" :busy="!!busy" @click="save(match.id, choice, true)"
                >Zmień i usuń</BaseButton
              >
            </div>
            <div v-else>
              <span>Kto wygrał?</span>
              <BaseButton
                v-for="side in ['A', 'B'] as const"
                :key="side"
                :tone="match.winner === side ? 'primary' : 'secondary'"
                :aria-pressed="match.winner === side"
                :disabled="busy || match.winner === side"
                @click="save(match.id, side)"
                >{{ teams[side === 'A' ? match.a : match.b] }}</BaseButton
              >
              <BaseButton
                v-if="match.winner"
                tone="danger"
                :disabled="busy"
                @click="save(match.id, null)"
                >Usuń wynik</BaseButton
              >
            </div>
          </td>
        </tr>
      </template>
    </BaseTable>
    <p v-if="editable && !maps?.length">
      Dodaj pierwszą mapę w zakładce <RouterLink to="/mapy">Mapy</RouterLink>.
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="actions">
      <BaseButton :disabled="busy" @click="emit('close')">Zamknij</BaseButton>
      <BaseButton v-if="next" tone="primary" :disabled="busy" @click="emit('next')">{{
        next
      }}</BaseButton>
    </div>
  </BaseDialog>
</template>
<style scoped>
.round-dialog {
  width: min(880px, 94vw);
}
td {
  height: 62px;
}
.map {
  color: #a4acbf;
}
.map select {
  width: 350px;
  max-width: 100%;
  height: 38px;
  margin: 0;
  padding: 0 10px;
  background: #262332;
  font-size: 14px;
  font-weight: 700;
  text-overflow: ellipsis;
}
.map select.empty {
  color: #a4acbf;
}
.tools {
  text-align: right;
}
.tools button {
  height: 32px;
  margin-left: 10px;
  padding: 0 18px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.tools button:hover:enabled {
  filter: brightness(1.25);
}
.choice td {
  background: #1c1c26;
}
.choice div {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0;
  white-space: normal;
}
.choice .secondary {
  background: #343442;
}
.round-dialog .actions {
  margin-top: 20px;
}
.actions button:last-child:not(:first-child) {
  flex: 0 1 280px;
}
@media (max-width: 680px) {
  /* The map and the button move below their match, so nothing hides behind the edge of the dialog. */
  .round-dialog :deep(tr) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 84px 72px;
    align-items: center;
    border-bottom: 1px solid #27272f;
  }
  .round-dialog :deep(:is(th, td)) {
    height: auto;
    border: 0;
    white-space: normal;
    overflow-wrap: anywhere;
  }
  .round-dialog.editable :deep(tr) {
    grid-template-columns: minmax(0, 1fr) 128px;
  }
  .round-dialog.editable :deep(:is(th:nth-child(2), th:nth-child(4))) {
    display: none;
  }
  .editable .map {
    order: 1;
    padding-top: 0;
  }
  .tools {
    order: 2;
    padding-top: 0;
  }
  .tools button {
    width: 100%;
    height: 38px;
    margin: 0;
    padding: 0 8px;
  }
  .choice td {
    grid-column: 1 / -1;
  }
}
</style>
