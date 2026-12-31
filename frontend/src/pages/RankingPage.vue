<script setup lang="ts">
import { archiveSchema, type Archive } from '@pzw/shared';
import { get } from '../api/client';
import { watch } from 'vue';

import { ref, computed } from 'vue';
import { standings } from './preview';
import BaseInput from '../components/base/BaseInput.vue';
import BaseTable from '../components/base/BaseTable.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
import HeroArt from '../components/shared/HeroArt.vue';
const props = defineProps<{ archive?: boolean }>();
const search = ref('');
const history = ref<Archive>([]);
const selected = ref('');
const current = computed(() => history.value.find((s) => s.id === selected.value));
const status = ref('');

async function load() {
  status.value = 'Ładowanie sezonów…';
  try {
    history.value = await get('seasons/archive', archiveSchema);
    selected.value = history.value[0]?.id ?? '';
    status.value = selected.value ? '' : 'Brak zakończonych sezonów.';
  } catch {
    status.value = 'Nie udało się pobrać historii.';
  }
}

watch(
  () => props.archive,
  (archive) => {
    search.value = '';
    if (archive) void load();
  },
  { immediate: true },
);

const rows = computed(() => {
  const source = props.archive
    ? (current.value?.ranking ?? []).map((r) => {
        const games = r.wins + r.losses;
        return [
          r.place,
          r.nick,
          r.race,
          r.rank,
          r.points,
          games,
          r.wins,
          r.losses,
          games ? ((100 * r.wins) / games).toFixed(1).replace('.', ',') + '%' : '—',
          r.place <= 4 && games >= (current.value?.minimumGames ?? 40) ? 'MMR' : 'PKT',
        ] as const;
      })
    : standings;
  return source.filter((row) => row[1].toLowerCase().includes(search.value.trim().toLowerCase()));
});
</script>
<template>
  <header class="hero">
    <div>
      <small>{{
        archive ? 'PZW+ / Warcraft III / 3v3' : 'Sezon 01 / Warcraft III / 3v3 · Podgląd'
      }}</small>
      <h1>{{ archive ? 'Historia' : 'Ranking' }}</h1>
    </div>
    <HeroArt />
  </header>
  <section v-if="archive">
    <p v-if="status" role="status">{{ status }}</p>
    <template v-else-if="current">
      <label
        >Sezon<select v-model="selected" class="max-w-sm mb-5">
          <option v-for="s in history" :value="s.id" :key="s.id">{{ s.name }}</option>
        </select></label
      >
      <template v-if="current.result"
        ><small>Mistrzowie / {{ current.name }} · 3 : {{ current.result.losses }}</small>
        <h2>{{ current.result.team }}</h2>
        <p>{{ current.result.players.join(' · ') }}</p></template
      >
    </template>
  </section>
  <section v-if="!archive || (!status && current)">
    <div class="max-w-sm mb-5">
      <BaseInput v-model="search" label="Gracz" placeholder="Szukaj gracza…" />
    </div>
    <BaseTable
      :headers="[
        '#',
        'Gracz',
        'Rasa',
        'Ranga',
        'PKT',
        'Gry',
        'W',
        'L',
        'Win ratio',
        'Klasyfikacja',
      ]"
    >
      <tr v-for="[place, nick, race, rank, points, games, w, l, ratio, kind] in rows" :key="place">
        <td :class="{ 'text-[#f9cb65]': kind === 'MMR' }">{{ place }}</td>
        <td>
          <b>{{ nick }}</b>
        </td>
        <td><RaceBadge :race="race" /></td>
        <td>{{ rank }}</td>
        <td>{{ points }}</td>
        <td>{{ games }}</td>
        <td class="ready">{{ w }}</td>
        <td class="text-[#ff9595]">{{ l }}</td>
        <td>{{ ratio }}</td>
        <td :class="{ 'text-[#f9cb65]': kind === 'MMR' }">{{ kind }}</td>
      </tr>
      <tr v-if="!rows.length">
        <td colspan="10">Brak wyników</td>
      </tr></BaseTable
    >
  </section>
</template>
