<script setup lang="ts">
import HeroArt from '../components/shared/HeroArt.vue';
import { onMounted, ref } from 'vue';
import { get } from '../api/client';
import { publicSeasonSchema } from '@pzw/shared';
const season = ref('');

onMounted(async () => {
  try {
    season.value = (await get('seasons/active', publicSeasonSchema))?.name ?? '';
  } catch {
    season.value = '';
  }
});
</script>
<template>
  <header class="hero">
    <div>
      <small>Warcraft III / 3v3 · Podgląd</small>
      <h1 v-if="season" class="break-words">{{ season }}</h1>
      <p>Polski Związek Warcrafta</p>
    </div>
    <HeroArt />
  </header>
  <div class="cards">
    <RouterLink to="/ranking"
      ><section><small>Gracze</small><strong>18</strong>Ranking →</section></RouterLink
    >
    <RouterLink to="/statystyki"
      ><section><small>Rozegrane mecze</small><strong>117</strong>Statystyki →</section></RouterLink
    >
  </div>
  <section>
    <small>YouTube / KroLu</small>
    <h2>Najnowszy film</h2>
    <p>Warcraft III / PZW+ · 3v3 z widzami</p>
  </section>
</template>
