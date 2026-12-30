<script setup lang="ts">
import { ref, computed } from 'vue';
import { standings } from './preview';
import BaseInput from '../components/base/BaseInput.vue';
import BaseTable from '../components/base/BaseTable.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
import HeroArt from '../components/shared/HeroArt.vue';
defineProps<{ archive?: boolean }>();
const search = ref('');
const rows = computed(() =>
  standings.filter((row) => row[1].toLowerCase().includes(search.value.trim().toLowerCase())),
);
</script>
<template>
  <header class="hero">
    <div>
      <small>Sezon {{ archive ? '00' : '01' }} / Warcraft III / 3v3 · Podgląd</small>
      <h1>{{ archive ? 'Historia' : 'Ranking' }}</h1>
    </div>
    <HeroArt />
  </header>
  <section v-if="archive">
    <small>Mistrzowie sezonu 00</small>
    <h2>Wiking · Rezun · Maras</h2>
    <b>3 : 1</b>
  </section>
  <section>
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
      <tr v-for="[place, nick, race, rank, points, games, w, l, ratio, kind] in rows" :key="nick">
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
