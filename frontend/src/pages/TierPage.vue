<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { publicTiersSchema, type AdminTiers, type PublicTiers } from '@pzw/shared';
import { get } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import { plural, rankColor } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import RankManager from '../components/shared/RankManager.vue';
import Toast from '../components/shared/Toast.vue';

const auth = useAuth();
const router = useRouter();
const data = ref<PublicTiers | AdminTiers>();
const failed = ref(false);
const managed = ref<{ short?: string }>();
const notice = ref('');
let version = 0;

const players = computed(() => data.value?.tiers.reduce((n, t) => n + t.players.length, 0) ?? 0);
const ranks = computed(() => data.value?.tiers.filter((t) => t.short !== '—').length ?? 0);

async function load() {
  const current = ++version;
  failed.value = false;
  try {
    const result = auth.authenticated ? await auth.tiers() : await get('tiers', publicTiersSchema);
    if (current === version) data.value = result;
  } catch {
    if (current === version) failed.value = !data.value;
  }
}

onMounted(load);

useLive(load);

watch(
  () => auth.authenticated,
  () => {
    // Never leave ratings on screen after the session ends.
    data.value = undefined;
    managed.value = undefined;
    void load();
  },
);

function saved(message: string) {
  notice.value = message;
  void load();
}
</script>
<template>
  <header class="tier-head">
    <div>
      <small
        >{{ data?.season ? data.season + '　/　' : ''
        }}{{ auth.authenticated ? 'Panel streamera' : 'Warcraft III　/　3v3' }}</small
      >
      <h1>Tier Lista</h1>
      <p v-if="data">
        {{ plural(players, 'gracz', 'graczy', 'graczy') }}　/　{{
          plural(ranks, 'ranga', 'rangi', 'rang')
        }}
      </p>
    </div>
    <div v-if="auth.authenticated" class="commands">
      <BaseButton tone="primary" @click="managed = {}">Zarządzaj rangami</BaseButton>
      <BaseButton tone="primary" @click="router.push('/gracze')">Edytuj graczy</BaseButton>
    </div>
  </header>
  <section v-if="failed">
    <p role="alert">Nie udało się pobrać Tier Listy.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!data" role="status">Ładowanie Tier Listy…</section>
  <ul v-else class="tiers">
    <li
      v-for="(tier, i) in data.tiers"
      :key="tier.short"
      :style="{ '--tier': rankColor(i, data.tiers.length) }"
    >
      <b class="rank" :title="tier.name"
        ><img v-if="tier.image" :src="tier.image" alt="" />{{ tier.short }}</b
      >
      <ul class="people" :aria-label="tier.name">
        <li
          v-for="player in tier.players"
          :key="player.id"
          class="race"
          :data-race="player.race"
          :title="player.race + ('mmr' in player ? ' · MMR ' + Math.round(player.mmr) : '')"
        >
          {{ player.nick }}<span class="sr-only">, {{ player.race }}</span>
        </li>
      </ul>
      <button
        v-if="auth.authenticated && tier.short !== '—'"
        class="edit"
        :aria-label="'Edytuj rangę ' + tier.short"
        @click="managed = { short: tier.short }"
      >
        Edytuj rangę
      </button>
    </li>
  </ul>
  <RankManager v-if="managed" v-bind="managed" @close="managed = undefined" @saved="saved" />
  <Toast v-if="notice && !managed" @close="notice = ''">{{ notice }}</Toast>
</template>
<style scoped>
.tier-head,
.commands {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
  flex-wrap: wrap;
}
.tier-head p {
  font-size: 18px;
}
.commands button {
  width: 249px;
  height: 46px;
  padding: 6px 12px;
}
.tiers {
  overflow: hidden;
  border-radius: 14px;
  background: var(--color-panel);
}
.tiers > li {
  display: grid;
  grid-template-columns: 158px minmax(0, 1fr) auto;
  align-items: center;
  min-height: 82px;
  padding: 12px 28px 12px 0;
  border-left: 8px solid var(--tier);
  border-bottom: 1px solid #27272f;
}
.tiers > li:last-child {
  border-bottom: 0;
}
.rank {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 122px;
  color: var(--tier);
  font-weight: 900;
  font-style: italic;
  font-size: 25px;
}
.rank img {
  width: 36px;
  height: 36px;
  object-fit: contain;
}
.people {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.people li {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 18px;
  line-height: 36px;
}
.edit {
  width: 154px;
  height: 32px;
  margin-left: 16px;
  border-radius: 8px;
  background: #252331;
  color: var(--color-accent);
  font-size: 15px;
  font-weight: 700;
}
.edit:hover {
  filter: brightness(1.25);
}
@media (min-width: 1200px) {
  .tier-head {
    margin-top: calc(36px - min(2.6vw, 50px));
    min-height: 152px;
    line-height: normal;
    align-items: flex-start;
  }
  .tier-head h1 {
    font-size: 55px;
    line-height: 67px;
    margin: 14px 0 12px;
  }
  .commands {
    margin-top: 41px;
  }
}
@media (max-width: 680px) {
  .commands {
    width: 100%;
  }
  .commands button {
    flex: 1;
    width: auto;
  }
  .tiers > li {
    grid-template-columns: 1fr auto;
    gap: 10px;
    padding-right: 12px;
  }
  .rank {
    justify-content: flex-start;
    width: auto;
    padding-left: 14px;
  }
  .people {
    grid-column: 1 / -1;
    grid-row: 2;
    padding-left: 12px;
  }
  .people:empty {
    display: none;
  }
  .edit {
    width: 120px;
  }
}
</style>
