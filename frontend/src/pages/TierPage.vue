<script setup lang="ts">
import { useRoute } from 'vue-router';
import { ranks, standings } from './preview';
import RaceBadge from '../components/shared/RaceBadge.vue';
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
    <div class="line" v-for="rank in ranks" :key="rank">
      <small>{{ rank }}</small>
      <div class="flex flex-wrap gap-4">
        <span v-for="row in standings.filter((r) => r[3] === rank)" :key="row[1]"
          >{{ row[1] }} <RaceBadge :race="row[2]"
        /></span>
      </div>
    </div>
  </section>
</template>
