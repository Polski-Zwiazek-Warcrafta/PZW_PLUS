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
    <section>
      <h2>Konto streamera</h2>
      <p>KroLu · Organizator ligi</p>
      <div class="line">Administratorzy <b>Paweł · Wiking · KroLu</b></div>
    </section>
    <section>
      <h2>Punktacja</h2>
      <div class="line" v-for="(v, k) in { Wygrana: '+3', Bonus: '+4', Porażka: '−1' }" :key="k">
        {{ k }}<b>{{ v }}</b>
      </div>
    </section>
  </div>
</template>
