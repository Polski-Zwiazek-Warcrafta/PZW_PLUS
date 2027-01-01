<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import {
  settingsSchema,
  statsSchema,
  videoSchema,
  type Settings,
  type Stats,
  type Video,
} from '@pzw/shared';
import { get } from '../api/client';
import { useLive } from '../live';
import HeroArt from '../components/shared/HeroArt.vue';
import SocialLinks from '../components/shared/SocialLinks.vue';
import VideoCard from '../components/shared/VideoCard.vue';

const stats = ref<Stats>();
const video = ref<Video | null>(null);
const links = ref<Settings['links']>();
const linked = computed(() => Object.values(links.value ?? {}).some(Boolean));

// Every block loads on its own, so one missing source never empties the whole page.
async function loadStats() {
  try {
    const current = await get('stats', statsSchema);
    // Between seasons the page shows the totals of all seasons.
    stats.value = current.season ? current : await get('stats?scope=all', statsSchema);
  } catch {
    // A failed refresh keeps the last numbers.
  }
}

async function loadVideo() {
  try {
    video.value = await get('video', videoSchema.nullable());
  } catch {
    video.value = null;
  }
}

async function loadLinks() {
  try {
    links.value = await get('community', settingsSchema.shape.links);
  } catch {
    // The same applies to the links.
  }
}

useLive(() => {
  void loadStats();
  void loadLinks();
});

onMounted(() => {
  void loadStats();
  void loadVideo();
  void loadLinks();
});
</script>
<template>
  <header class="hero">
    <div>
      <small>Polski Związek Warcrafta　/　3v3</small>
      <h1>{{ stats?.season ?? 'PZW+' }}</h1>
      <div class="flex flex-wrap gap-3 mt-7">
        <RouterLink to="/ranking" class="btn primary">Ranking</RouterLink>
        <RouterLink to="/lobby" class="btn">Lobby</RouterLink>
      </div>
    </div>
    <HeroArt />
  </header>
  <div class="cards">
    <section class="tile">
      <div>
        <p>Gracze</p>
        <b>{{ stats?.players ?? '—' }}</b>
      </div>
      <RouterLink to="/ranking" class="btn">Ranking</RouterLink>
    </section>
    <section class="tile">
      <div>
        <p>Rozegrane mecze</p>
        <b>{{ stats?.matches ?? '—' }}</b>
      </div>
      <RouterLink to="/statystyki" class="btn">Statystyki</RouterLink>
    </section>
  </div>
  <VideoCard v-if="video" :video="video">
    <SocialLinks v-if="links" :links="links" />
  </VideoCard>
  <section v-else-if="links && linked">
    <h2>Linki społeczności</h2>
    <SocialLinks :links="links" />
  </section>
</template>
<style scoped>
h1 {
  font-size: clamp(36px, 4.2vw, 80px);
}
.hero .btn,
.tile .btn {
  min-width: 120px;
  text-align: center;
}
.btn:hover {
  filter: brightness(1.16);
}
.tile {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding-block: 20px;
}
.tile p {
  font-weight: 700;
}
.tile b {
  display: block;
  margin-top: 6px;
  font-size: clamp(30px, 2.3vw, 42px);
  line-height: 1.2;
}
</style>
