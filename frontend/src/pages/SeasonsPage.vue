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
  <section>
    <small>Aktywny sezon</small><strong>Sezon 01</strong>
    <p>18 graczy · 117 meczów</p>
  </section>
  <div class="cards">
    <section><small>Finaliści</small><strong>15</strong></section>
    <section><small>TOP 4 od</small><strong>40 gier</strong></section>
  </div>
</template>
