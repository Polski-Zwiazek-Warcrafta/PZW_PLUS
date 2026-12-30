<script setup lang="ts">
import { useRoute } from 'vue-router';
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
    <section v-for="source in ['Twitch', 'YouTube']" :key="source">
      <h2>{{ source }}</h2>
      <p>Kanał KroLu · !join</p>
      <div class="line">Czat <b>Niepołączony</b></div>
    </section>
  </div>
</template>
