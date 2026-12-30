<script setup lang="ts">
import { raceStats, maps, ranks, standings } from './preview';
import BaseTable from '../components/base/BaseTable.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
</script>
<template>
  <header>
    <small>Sezon 01 / 18 zawodników / 117 meczów · Podgląd</small>
    <h1>Statystyki</h1>
  </header>
  <div class="cards">
    <section v-for="group in raceStats" :key="group.title">
      <h2>{{ group.title }}</h2>
      <BaseTable :headers="['Rasa', 'Gracze', 'Udział', 'Win ratio']"
        ><tr v-for="[race, count, share, ratio] in group.rows" :key="race">
          <td><RaceBadge :race="race" /></td>
          <td>{{ count }}</td>
          <td>{{ share }}</td>
          <td>{{ ratio }}</td>
        </tr></BaseTable
      >
    </section>
    <section>
      <h2>Rozegrane mapy</h2>
      <div class="line" v-for="(map, i) in maps" :key="map">
        {{ map }}<b>{{ [31, 28, 24, 19, 15][i] }}</b>
      </div>
    </section>
    <section>
      <h2>Liczba graczy według rangi</h2>
      <div class="grid grid-cols-2 gap-x-6">
        <div v-for="rank in ranks" :key="rank" class="line">
          {{ rank }}<b>{{ standings.filter((row) => row[3] === rank).length }}</b>
        </div>
      </div>
    </section>
  </div>
</template>
