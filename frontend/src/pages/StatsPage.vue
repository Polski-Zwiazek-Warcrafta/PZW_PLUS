<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { statsSchema, type Stats, type StatsScope } from '@pzw/shared';
import { get } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import { plural } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import PageHead from '../components/shared/PageHead.vue';
import RaceStatsCard from '../components/shared/RaceStatsCard.vue';

const auth = useAuth();
const scope = ref<StatsScope>('season');
const stats = ref<Stats>();
const failed = ref(false);
let version = 0;

async function load() {
  const attempt = ++version;
  failed.value = false;
  try {
    const data = await get('stats?scope=' + scope.value, statsSchema);
    if (attempt === version) stats.value = data;
  } catch {
    if (attempt === version) failed.value = !stats.value;
  }
}

watch(
  scope,
  () => {
    stats.value = undefined;
    void load();
  },
  { immediate: true },
);

useLive(load);

const empty = computed(() => scope.value === 'season' && !stats.value?.season);
const mostMatches = computed(() => stats.value?.maps[0]?.matches ?? 1);
const mostPlayers = computed(() =>
  Math.max(1, ...(stats.value?.ranks ?? []).map((r) => r.players)),
);
</script>
<template>
  <PageHead
    title="Statystyki"
    :season="stats?.season ?? null"
    :place="auth.authenticated ? 'Panel streamera' : 'Warcraft III　/　3v3'"
  >
    <template v-if="stats && !empty"
      >{{ scope === 'all' ? 'Wszystkie sezony' : stats.season }}　/　{{
        plural(stats.players, 'zawodnik', 'zawodników', 'zawodników')
      }}　/　{{ plural(stats.matches, 'mecz', 'mecze', 'meczów') }}</template
    >
    <template #actions>
      <select v-model="scope" class="scope" aria-label="Zakres statystyk">
        <option value="season">Bieżący sezon</option>
        <option value="all">Wszystkie sezony</option>
      </select>
    </template>
  </PageHead>
  <section v-if="failed">
    <p role="alert">Nie udało się pobrać statystyk.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!stats" role="status">Ładowanie statystyk…</section>
  <section v-else-if="empty" role="status">Statystyki pojawią się po rozpoczęciu sezonu.</section>
  <div v-else class="charts">
    <RaceStatsCard title="Wszyscy gracze" :rows="stats.everyone" />
    <RaceStatsCard :title="'TOP ' + stats.top" :rows="stats.best" />
    <section>
      <h2>Rozegrane mapy</h2>
      <p v-if="!stats.maps.length">Brak rozegranych meczów.</p>
      <ul v-else class="maps">
        <li v-for="map in stats.maps" :key="map.name">
          <span>{{ map.name }}</span>
          <div aria-hidden="true">
            <i :style="{ width: (100 * map.matches) / mostMatches + '%' }"></i>
          </div>
          <b>{{ map.matches }}</b>
        </li>
      </ul>
    </section>
    <section>
      <h2>Liczba graczy według rangi</h2>
      <ul class="ranks" tabindex="0" aria-label="Liczba graczy według rangi">
        <li v-for="rank in stats.ranks" :key="rank.name" :title="rank.name">
          <b>{{ rank.players }}</b>
          <i
            :class="{ most: rank.players === mostPlayers }"
            :style="{ height: 170 * (rank.players / mostPlayers) + 'px' }"
            aria-hidden="true"
          ></i>
          <span>{{ rank.short }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>
<style scoped>
.charts {
  display: grid;
  gap: 20px;
}
@media (min-width: 1200px) {
  .charts {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
.scope {
  width: 220px;
  height: 46px;
  margin: 0;
  padding: 0 16px;
  background: var(--color-accent);
  color: #050507;
  font-size: 16px;
  font-weight: 700;
}
.scope option {
  background: var(--color-control);
  color: #f4f6fc;
}
.maps li {
  display: grid;
  grid-template-columns: minmax(0, 28%) minmax(0, 1fr) 40px;
  align-items: center;
  gap: 12px;
  padding: 13px 0;
}
.maps span {
  overflow-wrap: anywhere;
}
.maps i {
  display: block;
  height: 10px;
  border-radius: 5px;
  background: var(--color-accent);
}
.maps b {
  text-align: right;
}
.ranks {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  overflow-x: auto;
}
.ranks li {
  flex: 1 0 30px;
  display: grid;
  justify-items: center;
  gap: 10px;
  font-size: 14px;
  font-weight: 700;
}
.ranks i {
  width: 100%;
  max-width: 46px;
  min-height: 2px;
  border-radius: 5px;
  background: #574876;
}
.ranks .most {
  background: var(--color-accent);
}
.ranks span {
  color: #a6aec1;
  white-space: nowrap;
}
</style>
