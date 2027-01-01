<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import {
  archiveSchema,
  publicRankingSchema,
  type AdminPlayer,
  type AdminStanding,
  type Archive,
  type PublicRanking,
  type Standing,
} from '@pzw/shared';
import { get } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import BaseButton from '../components/base/BaseButton.vue';
import HeroArt from '../components/shared/HeroArt.vue';
import PlayerEditor from '../components/shared/PlayerEditor.vue';
import ProfileDialog from '../components/shared/ProfileDialog.vue';
import RankingTable from '../components/shared/RankingTable.vue';

const props = defineProps<{ archive?: boolean }>();
const auth = useAuth();
const search = ref('');
const field = ref<HTMLInputElement>();
const ranking = ref<Omit<PublicRanking, 'rows'> & { rows: (Standing | AdminStanding)[] }>();
const history = ref<Archive>([]);
const selected = ref('');
const status = ref('');
const failed = ref(false);
const profile = ref<Standing>();
const edited = ref<Omit<AdminPlayer, 'accounts'>>();
const current = computed(() => history.value.find((row) => row.id === selected.value));
const admin = computed(() => auth.authenticated && !props.archive);
let version = 0;

async function load() {
  const attempt = ++version;
  failed.value = false;
  if (props.archive ? !history.value.length : !ranking.value) {
    status.value = props.archive ? 'Ładowanie sezonów…' : 'Ładowanie rankingu…';
  }
  try {
    if (props.archive) {
      const seasons = await get('seasons/archive', archiveSchema);
      if (attempt !== version) return;
      history.value = seasons;
      if (!current.value) selected.value = seasons[0]?.id ?? '';
      status.value = seasons.length ? '' : 'Brak zakończonych sezonów.';
    } else {
      const data = auth.authenticated
        ? await auth.ranking()
        : await get('ranking', publicRankingSchema);
      if (attempt !== version) return;
      ranking.value = data;
      status.value = data.season ? '' : 'Ranking pojawi się po rozpoczęciu sezonu.';
    }
  } catch {
    // A failed refresh keeps the data that is already on screen.
    if (attempt !== version || !status.value) return;
    failed.value = true;
    status.value = props.archive
      ? 'Nie udało się pobrać historii.'
      : 'Nie udało się pobrać rankingu.';
  }
}

watch(
  [() => props.archive, () => auth.authenticated],
  () => {
    // Never leave ratings on screen after the session ends.
    ranking.value = undefined;
    profile.value = undefined;
    edited.value = undefined;
    search.value = '';
    void load();
  },
  { immediate: true },
);

function focusSearch(event: KeyboardEvent) {
  const typing = event.target instanceof Element && event.target.closest('input, select, dialog');
  if (event.key !== '/' || typing) return;
  event.preventDefault();
  field.value?.focus();
}

useLive(load);

onMounted(() => window.addEventListener('keydown', focusSearch));

onUnmounted(() => window.removeEventListener('keydown', focusSearch));

const rows = computed(() => {
  const source: (Standing | AdminStanding)[] = props.archive
    ? (current.value?.ranking ?? []).map((row) => ({
        ...row,
        id: null,
        form: [],
        kind:
          row.place <= 4 && row.wins + row.losses >= current.value!.minimumGames ? 'MMR' : 'PKT',
      }))
    : (ranking.value?.rows ?? []);
  const text = search.value.trim().toLowerCase();
  return source.filter((row) => row.nick.toLowerCase().includes(text));
});

function edit({ id, nick, race, mmr, deviation }: AdminStanding) {
  if (id && mmr !== null && deviation !== null) edited.value = { id, nick, race, mmr, deviation };
}

function saved() {
  edited.value = undefined;
  void load();
}
</script>
<template>
  <header class="hero">
    <div>
      <small
        >{{ archive ? 'PZW+　/　' : ranking?.season ? ranking.season + '　/　' : '' }}Warcraft
        III　/　3v3</small
      >
      <h1>{{ archive ? 'Historia' : 'Ranking' }}</h1>
    </div>
    <HeroArt />
  </header>
  <section v-if="status">
    <p :role="failed ? 'alert' : 'status'">{{ status }}</p>
    <BaseButton v-if="failed" class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="archive && current">
    <label
      >Sezon<select v-model="selected" class="max-w-sm mb-5">
        <option v-for="s in history" :key="s.id" :value="s.id">{{ s.name }}</option>
      </select></label
    >
    <template v-if="current.result"
      ><small>Mistrzowie / {{ current.name }} · 3 : {{ current.result.losses }}</small>
      <h2>{{ current.result.team }}</h2>
      <p>{{ current.result.players.join(' · ') }}</p></template
    >
  </section>
  <div v-if="!status" class="standings">
    <div class="tools">
      <label class="search"
        ><span class="sr-only">Szukaj gracza</span
        ><input ref="field" v-model="search" type="search" placeholder="Szukaj gracza…" /><kbd
          aria-hidden="true"
          >/</kbd
        ></label
      >
      <p v-if="!archive" class="legend">
        Ostatnie 10 gier <span class="won">Wygrana</span> <span class="lost">Porażka</span>
      </p>
    </div>
    <RankingTable
      :rows="rows"
      :ranks="ranking?.ranks ?? []"
      :finalists="archive ? 0 : (ranking?.finalists ?? 0)"
      :admin="admin"
      :archive="!!archive"
      @profile="(id) => (profile = rows.find((row) => row.id === id))"
      @edit="edit"
    />
  </div>
  <ProfileDialog
    v-if="profile?.id"
    :id="profile.id"
    :nick="profile.nick"
    @close="profile = undefined"
  />
  <PlayerEditor v-if="edited" :profile="edited" @close="edited = undefined" @saved="saved" />
</template>
<style scoped>
.standings {
  min-width: 0;
}
.tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 24px;
  margin-bottom: 16px;
}
.search {
  position: relative;
  width: min(350px, 100%);
}
.search input:not([type='checkbox']) {
  height: 52px;
  margin: 0;
  padding-right: 52px;
}
kbd {
  position: absolute;
  top: 13px;
  right: 13px;
  width: 26px;
  height: 26px;
  border-radius: 6px;
  background: #343442;
  color: #a4acbf;
  font: 700 14px/26px var(--font-sans);
  text-align: center;
  pointer-events: none;
}
.legend {
  font-size: 14px;
  font-weight: 700;
}
.legend span {
  margin-left: 14px;
}
.legend span::before {
  content: '';
  display: inline-block;
  width: 10px;
  height: 14px;
  margin-right: 6px;
  border-radius: 3px;
  background: currentColor;
  vertical-align: -2px;
}
.won {
  color: #63dab2;
}
.lost {
  color: #ff8186;
}
</style>
