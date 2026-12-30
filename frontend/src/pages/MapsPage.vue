<script setup lang="ts">
import { useRoute } from 'vue-router';
import { maps } from './preview';
const route = useRoute();
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>
  <div class="cards">
    <section v-for="map in maps" :key="map">
      <small>W puli</small>
      <h2>{{ map }}</h2>
      <p>Brak miniatury</p>
    </section>
  </div>
</template>
