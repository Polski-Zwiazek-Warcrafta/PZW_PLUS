<script setup lang="ts">
import { useRoute } from 'vue-router';
import BaseTable from '../components/base/BaseTable.vue';
const route = useRoute();
const groups = ['Wilki', 'Koboldy', 'Gwardia', 'Smoki', 'Wataha'];
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>
  <section><small>Wielki finał / BO5</small><strong>Wilki 2 : 1 Koboldy</strong></section>
  <section>
    <h2>Faza grupowa</h2>
    <BaseTable :headers="['Drużyna', 'W', 'L', 'Stan']"
      ><tr v-for="(name, i) in groups" :key="name">
        <td>{{ name }}</td>
        <td>{{ 4 - i }}</td>
        <td>{{ i }}</td>
        <td>{{ i < 2 ? 'Awans' : 'Koniec' }}</td>
      </tr></BaseTable
    >
  </section>
</template>
