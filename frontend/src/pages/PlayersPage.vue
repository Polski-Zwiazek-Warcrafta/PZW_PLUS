<script setup lang="ts">
import { useRoute } from 'vue-router';
import BaseTable from '../components/base/BaseTable.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
const route = useRoute();
const profiles = [
  ['Wiking', 'Nocne elfy', '1893', '83', 'YouTube'],
  ['Rezun', 'Nieumarli', '1871', '86', 'Twitch'],
  ['Maras', 'Ludzie', '1849', '89', 'Twitch'],
  ['Varg', 'Ludzie', '1827', '92', 'YouTube'],
  ['K2Size', 'Orki', '1805', '95', 'Twitch'],
  ['KroLu', 'Nocne elfy', '1783', '98', 'Twitch'],
  ['DwieTwarze', 'Nocne elfy', '1761', '101', 'YouTube'],
  ['Hermeus', 'Nieumarli', '1739', '104', 'Twitch'],
  ['eLKeWLo', 'Ludzie', '1717', '107', 'Twitch'],
  ['Kiszon', 'Ludzie', '1695', '110', 'YouTube'],
  ['Atobos', 'Orki', '1673', '113', 'Twitch'],
] as const;
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>
  <section>
    <h2>Zawodnicy</h2>
    <BaseTable :headers="['Nick', 'Rasa', 'MMR', 'Dewiacja', 'Konto']"
      ><tr v-for="[name, race, mmr, dev, account] in profiles" :key="name">
        <td>{{ name }}</td>
        <td><RaceBadge :race="race" /></td>
        <td>{{ mmr }}</td>
        <td>{{ dev }}</td>
        <td>{{ account }}</td>
      </tr></BaseTable
    >
  </section>
</template>
