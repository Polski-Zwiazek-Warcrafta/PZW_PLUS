<script setup lang="ts">
import { computed, ref } from 'vue';
import type { AdminFinals, FinalsCandidate, FinalsTeamsInput } from '@pzw/shared';
import { plural } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';

// The streamer builds teams of three from the finalists. A reserve may be any player of the league.
const props = defineProps<{
  finalists: number;
  teams: AdminFinals['teams'];
  candidates: FinalsCandidate[];
  busy?: boolean;
  error?: string;
}>();
const emit = defineEmits<{ close: []; save: [FinalsTeamsInput] }>();
const started = props.teams.length > 0;
const count = props.finalists / 3;
const finalists = computed(() =>
  props.candidates.filter((row) => row.place !== null && row.place <= props.finalists),
);
const reserves = computed(() =>
  props.candidates
    .filter((row) => !finalists.value.includes(row))
    .sort((a, b) => a.nick.localeCompare(b.nick, 'pl')),
);

function isReserve(id: string) {
  return reserves.value.some((row) => row.id === id);
}

const rows = ref(
  Array.from({ length: count }, (_, i) => {
    const players = [0, 1, 2].map((slot) => props.teams[i]?.players[slot]?.id ?? '');
    return { name: props.teams[i]?.name ?? '', players, reserve: players.some(isReserve) };
  }),
);
const warning = ref('');
const owners = computed(
  () =>
    new Map(
      rows.value.flatMap((row, i) =>
        row.players.filter(Boolean).map((id) => [id, row.name.trim() || 'Drużyna ' + (i + 1)]),
      ),
    ),
);
const free = computed(() => finalists.value.filter((row) => !owners.value.has(row.id)));
const matches = (count * (count - 1)) / 2;

function label(player: FinalsCandidate, own: string) {
  const owner = player.id === own ? undefined : owners.value.get(player.id);
  return player.nick + (owner ? ' (' + owner + ')' : '');
}

// Choosing somebody from another place swaps both players, so nobody is ever used twice.
function choose(team: number, slot: number, id: string) {
  const previous = rows.value[team]!.players[slot]!;
  for (const row of rows.value) {
    const taken = id ? row.players.indexOf(id) : -1;
    if (taken >= 0) {
      row.players[taken] = previous;
      if (isReserve(previous)) row.reserve = true;
    }
  }
  rows.value[team]!.players[slot] = id;
  warning.value = '';
}

function submit() {
  if (props.busy) return;
  const names = rows.value.map((row) => row.name.trim());
  if (names.some((name) => !name)) warning.value = 'Nazwij każdą drużynę.';
  else if (new Set(names.map((name) => name.toLowerCase())).size < names.length) {
    warning.value = 'Każda drużyna musi mieć inną nazwę.';
  } else if (rows.value.some((row) => row.players.includes(''))) {
    warning.value = 'Wybierz trzech graczy do każdej drużyny.';
  } else {
    warning.value = '';

    emit('save', {
      teams: rows.value.map((row, i) => ({ name: names[i]!, players: [...row.players] })),
    });
  }
}
</script>
<template>
  <BaseDialog
    class="panel-dialog teams-dialog"
    title="Składy finałowe"
    @close="!busy && emit('close')"
  >
    <form novalidate @submit.prevent="submit">
      <small
        >{{ plural(finalists.length, 'finalista', 'finalistów', 'finalistów') }}　/　{{
          plural(count, 'drużyna', 'drużyny', 'drużyn')
        }}　/　Nazwy nadane przez streamera</small
      >
      <ul>
        <li v-for="(row, i) in rows" :key="i">
          <label class="name"
            >Nazwa<input
              v-model="row.name"
              :aria-label="'Nazwa drużyny ' + (i + 1)"
              :placeholder="'Drużyna ' + (i + 1)"
              maxlength="40"
              autocomplete="off"
              :disabled="busy"
              @input="warning = ''"
          /></label>
          <select
            v-for="slot in [0, 1, 2]"
            :key="slot"
            :aria-label="'Drużyna ' + (i + 1) + ', gracz ' + (slot + 1)"
            :value="row.players[slot]"
            :class="{ empty: !row.players[slot] }"
            :disabled="busy"
            @change="choose(i, slot, ($event.target as HTMLSelectElement).value)"
          >
            <option value="">Wybierz gracza</option>
            <optgroup :label="'Finaliści TOP ' + props.finalists">
              <option v-for="player in finalists" :key="player.id" :value="player.id">
                {{ label(player, row.players[slot]!) }}
              </option>
            </optgroup>
            <optgroup v-if="row.reserve" label="Rezerwowi">
              <option v-for="player in reserves" :key="player.id" :value="player.id">
                {{ label(player, row.players[slot]!) }}
              </option>
            </optgroup>
          </select>
          <button
            type="button"
            class="reserve"
            :aria-pressed="row.reserve"
            :aria-label="'Rezerwowi w drużynie ' + (i + 1)"
            :title="
              row.reserve
                ? 'Na listach są też gracze spoza finalistów'
                : 'Dodaj do list graczy spoza finalistów'
            "
            :disabled="busy || !reserves.length || row.players.some(isReserve)"
            @click="row.reserve = !row.reserve"
          >
            Rezerwowy
          </button>
        </li>
      </ul>
      <p v-if="free.length" class="free">
        Bez drużyny: {{ free.map((player) => player.nick).join(', ') }}
      </p>
      <p v-if="started" class="free">Wpisane wyniki zostają przy drużynach.</p>
      <p v-if="warning || error" role="alert">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton>
        <BaseButton type="submit" tone="primary" :busy="!!busy">{{
          started
            ? 'Zapisz składy'
            : 'Generuj ' + plural(matches, 'spotkanie', 'spotkania', 'spotkań')
        }}</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.teams-dialog {
  width: min(1120px, 94vw);
}
ul {
  display: grid;
  gap: 14px;
  margin-top: 24px;
}
li {
  display: grid;
  grid-template-columns: minmax(0, 190fr) repeat(4, minmax(0, 190fr));
  align-items: center;
  gap: 14px;
  padding: 14px 18px;
  border-radius: 10px;
  background: #1c1c26;
}
.name {
  color: var(--color-accent);
  font-size: 13px;
  text-transform: uppercase;
}
.teams-dialog .name input {
  height: 38px;
  margin-top: 6px;
  padding: 0 10px;
  font-size: 18px;
  font-weight: 700;
}
.teams-dialog select {
  height: 38px;
  margin: 0;
  padding: 0 10px;
  background: #262332;
  font-size: 14px;
  font-weight: 700;
  text-overflow: ellipsis;
}
.teams-dialog select.empty {
  color: #a4acbf;
}
.reserve {
  height: 38px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.reserve[aria-pressed='true'] {
  background: var(--color-accent);
  color: #050507;
}
.panel-dialog .free {
  margin-top: 16px;
  font-size: 15px;
}
.actions button:last-child {
  flex: 0 1 277px;
}
.actions button:first-child {
  flex: 0 1 150px;
}
@media (max-width: 900px) {
  li {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
}
</style>
