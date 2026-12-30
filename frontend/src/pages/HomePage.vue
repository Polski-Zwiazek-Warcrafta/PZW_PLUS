<script setup lang="ts">
import HeroArt from '../components/shared/HeroArt.vue';
</script>
<template>
  <header class="hero">
    <div>
      <small>Warcraft III / 3v3 · Podgląd</small>
      <h1>Sezon 01</h1>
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
