<script setup lang="ts">
import { useRoute } from 'vue-router';
import BaseTable from '../components/base/BaseTable.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
const route = useRoute();
import { ref, onMounted } from 'vue';
import type { AdminPlayer } from '@pzw/shared';
import { useAuth } from '../stores/auth';
const auth = useAuth();
const profiles = ref<AdminPlayer[]>([]);
const failed = ref(false);

onMounted(async () => {
  try {
    profiles.value = await auth.players();
  } catch {
    failed.value = true;
  }
});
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
    <p v-if="failed" role="alert">Nie udało się pobrać zawodników.</p>
    <BaseTable v-else :headers="['Nick', 'Rasa', 'MMR', 'Dewiacja', 'Konto']"
      ><tr
        v-for="{ nick: name, race, mmr, deviation: dev, platform: account } in profiles"
        :key="name"
      >
        <td>{{ name }}</td>
        <td><RaceBadge :race="race" /></td>
        <td>{{ mmr }}</td>
        <td>{{ dev }}</td>
        <td>{{ account }}</td>
      </tr></BaseTable
    >
  </section>
</template>
