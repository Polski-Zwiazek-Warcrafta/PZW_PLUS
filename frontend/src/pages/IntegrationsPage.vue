<script setup lang="ts">
import { useRoute } from 'vue-router';
import { ref, onMounted } from 'vue';
import { useAuth } from '../stores/auth';
import type { Channel } from '@pzw/shared';
const route = useRoute();
const auth = useAuth();
const channels = ref<Channel[]>([]);
const loading = ref(true);
const failed = ref(false);

onMounted(async () => {
  try {
    channels.value = await auth.integrations();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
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
  <div class="cards">
    <section v-for="source in ['Twitch', 'YouTube']" :key="source">
      <h2>{{ source }}</h2>
      <p v-if="failed" role="alert">Nie udało się pobrać konfiguracji.</p>
      <p v-else-if="loading">Ładowanie…</p>
      <p v-else>
        {{ channels.find((c) => c.platform === source.toLowerCase())?.channelId ?? 'Brak kanału' }}
        · !join
      </p>
      <div class="line">Czat <b>Niepołączony</b></div>
    </section>
  </div>
</template>
