<script setup lang="ts">
import { useRoute } from 'vue-router';
import { standings } from './preview';
import first from '../assets/krolu.png';
import second from '../assets/krolu1.png';
import third from '../assets/krolu2.png';
const route = useRoute();
const roster = [
  ...standings.map((r) => r[1]),
  'Pawlik',
  'Talos',
  'Senna',
  'Mroczny',
  'RedFox',
  'Jaskier',
];
const balances = ['Można grać', 'Lekka przewaga A', 'Duża przewaga B', 'Można grać'];
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>

  <section>
    <small>Tura 01 / Gnoll Wood</small>
    <h2>Zapisy zakończone</h2>
    <p>Zgłoszenia · 31 osób</p>
  </section>
  <div class="cards">
    <section v-for="(title, i) in balances" :key="i">
      <div class="reaction" :class="'state' + (i % 3)">
        <div>
          <small>Lobby 0{{ i + 1 }} / Gnoll Wood</small>
          <h3>{{ title }}</h3>
        </div>
        <img :src="[first, second, third][i % 3]" alt="" />
      </div>
      <div class="line" v-for="(side, j) in ['A', 'B']" :key="side">
        <b>Drużyna {{ side }}</b
        >{{ roster.slice(i * 6 + j * 3, i * 6 + j * 3 + 3).join(' · ') }}
      </div>
    </section>
  </div>
</template>
