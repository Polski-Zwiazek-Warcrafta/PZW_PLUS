<script setup lang="ts">
import { useRoute } from 'vue-router';
import { maps } from './preview';
import BaseTable from '../components/base/BaseTable.vue';
const route = useRoute();
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>
  <section>
    <h2>Ostatnie wyniki</h2>
    <BaseTable :headers="['Mecz', 'Lobby', 'Mapa', 'Zwycięzca', 'Stan']"
      ><tr v-for="(map, i) in maps" :key="map">
        <td>#{{ 117 - i }}</td>
        <td>0{{ i + 1 }}</td>
        <td>{{ map }}</td>
        <td>Drużyna {{ i % 2 ? 'B' : 'A' }}</td>
        <td class="ready">Zapisany</td>
      </tr></BaseTable
    >
  </section>
</template>
