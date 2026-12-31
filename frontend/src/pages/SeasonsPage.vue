<script setup lang="ts">
import { computed, ref, onMounted } from 'vue';
import type { CreateSeason, SeasonPanel } from '@pzw/shared';
import { useAuth } from '../stores/auth';
import BaseButton from '../components/base/BaseButton.vue';
import SeasonDialog from '../components/shared/SeasonDialog.vue';
import Toast from '../components/shared/Toast.vue';
const auth = useAuth();
const panel = ref<SeasonPanel>();
const loading = ref(true);
const open = ref(false);
const saving = ref(false);
const notice = ref('');
const error = ref('');

async function load() {
  loading.value = true;
  try {
    panel.value = await auth.seasonPanel();
  } catch {
    panel.value = undefined;
  } finally {
    loading.value = false;
  }
}

async function start(data: CreateSeason) {
  if (!panel.value || panel.value.active || saving.value) return;
  saving.value = true;
  error.value = '';
  try {
    panel.value.active = await auth.startSeason(data);
    open.value = false;
    notice.value = 'Sezon rozpoczęty';
  } catch (e) {
    if (e instanceof Error && e.message === 'active_season') {
      open.value = false;
      notice.value = 'Inny sezon jest już aktywny.';
      await load();
    } else
      error.value =
        e instanceof Error && e.message === 'invalid_season'
          ? 'Sprawdź dane sezonu i dostępność wybranych map.'
          : 'Nie udało się potwierdzić zapisu. Sprawdź połączenie i spróbuj ponownie.';
  } finally {
    saving.value = false;
  }
}

const active = computed(() => panel.value?.active);
const suggestion = computed(
  () =>
    'Sezon ' + String((panel.value?.closed?.length ?? 0) + (active.value ? 2 : 1)).padStart(2, '0'),
);

function create() {
  if (active.value) return;
  error.value = '';
  open.value = true;
}

onMounted(load);
</script>
<template>
  <header class="season-head">
    <small>{{ active ? active.name + '　 /　 ' : '' }}Panel streamera</small>
    <h1>Sezony</h1>
    <p>Organizacja ligi{{ active ? '　/　' + active.name + ' w toku' : '' }}</p>
    <b v-if="panel">{{ active ? 1 : 0 }} / 1 aktywny sezon</b>
  </header>
  <section v-if="loading" role="status">Ładowanie sezonu…</section>
  <section v-else-if="!panel">
    <h2 role="alert">Nie udało się pobrać sezonu</h2>
    <BaseButton @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <div v-else class="season-grid">
    <section class="current">
      <img alt="" src="../assets/wieza.png" />
      <small>{{
        active
          ? active.phase === 'finals'
            ? 'Aktywny sezon / Finały'
            : 'Aktywny sezon'
          : 'Liga PZW+'
      }}</small>
      <strong>{{ active?.name ?? 'Brak sezonu' }}</strong>
      <div class="metrics">
        <div>
          Gracze<b>{{ panel.players ?? 0 }}</b>
        </div>
        <div>
          Mecze<b>{{ panel.matches ?? 0 }}</b>
        </div>
        <div>
          Finaliści<b>{{ active?.finalists ?? '—' }}</b>
        </div>
      </div>
      <template v-if="active">
        <p>TOP 4 od {{ active.minimumGames }} gier　/　Liczba finalistów i próg są zablokowane.</p>
        <div class="flex gap-5 flex-wrap">
          <BaseButton disabled tone="primary" title="Dostępne w kolejnym etapie"
            >Zakończ fazę ligową</BaseButton
          ><BaseButton disabled title="Dostępne w kolejnym etapie">Usuń sezon</BaseButton>
        </div>
      </template>
      <p v-else>Brak aktywnego sezonu. Ustal zasady kwalifikacji i rozpocznij sezon.</p>
    </section>
    <section class="archive">
      <h2>Zakończone sezony</h2>
      <div class="archive-row"><span>Nazwa</span><span>Mistrzowie</span><span>Finał</span></div>
      <div v-for="row in panel.closed" :key="row.id" class="archive-row">
        <b>{{ row.name }}</b><span>—</span><span>—</span>
      </div>
      <p v-if="!panel.closed?.length">Brak zakończonych sezonów.</p>
    </section>
    <section class="new-season">
      <h2>Nowy sezon</h2>
      <div class="summary">
        <div
          v-for="(value, label) in {
            'Nazwa sezonu': suggestion,
            'Liczba finalistów': 15,
            'Minimum gier do TOP 4 MMR': 40,
            'Pula map':
              panel.maps.length + ' ' + (panel.maps.length === 1 ? 'mapa' : 'map') + '　▾',
          }"
          :key="label"
        >
          {{ label }}<b>{{ value }}</b>
        </div>
      </div>
      <p>
        {{
          active ? 'Najpierw zakończ bieżący sezon.' : 'Ustawienia możesz zmienić przed startem.'
        }}
      </p>
      <BaseButton :disabled="!!active" :tone="active ? 'secondary' : 'primary'" @click="create"
        >Utwórz sezon</BaseButton
      >
    </section>
  </div>
  <SeasonDialog
    v-if="open && panel"
    :suggestion="suggestion"
    :maps="panel.maps"
    :busy="saving"
    :error="error"
    @close="open = false"
    @start="start"
  />
  <Toast v-if="notice" @close="notice = ''">{{ notice }}</Toast>
</template>
<style scoped>
.season-head {
  position: relative;
  line-height: normal;
  overflow-wrap: anywhere;
}
.season-head small {
  display: block;
  line-height: 18px;
}
.season-head small,
.season-head b,
.current small {
  font-size: 15px;
}
.season-head b {
  color: #beaaff;
}
.season-head p {
  font-size: 18px;
  color: #a4acbf;
}
.season-grid {
  display: grid;
  grid-template-columns: minmax(0, 976fr) minmax(320px, 554fr);
  gap: 24px;
  line-height: normal;
}
.season-grid section {
  border-radius: 14px;
  padding: 24px 28px;
}
.season-grid h2 {
  font-size: 24px;
  line-height: 29px;
  margin: 0;
}
.season-grid .current {
  position: relative;
  isolation: isolate;
  padding: 43px 36px;
  min-height: 480px;
}
.current img {
  position: absolute;
  z-index: -1;
  right: 5.84%;
  top: 20px;
  width: 21.72%;
  height: 418px;
  object-fit: contain;
  mix-blend-mode: screen;
}
.current small {
  color: #63dab2;
  display: block;
  line-height: 18px;
}
.current strong {
  font-size: clamp(34px, 3vw, 58px);
  margin: 39px 0 61px;
  line-height: 70px;
  width: 75%;
  text-transform: uppercase;
  overflow-wrap: anywhere;
}
.metrics {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  width: min(78%, 588px);
  font-size: 15px;
  color: #a4acbf;
  font-weight: 700;
  line-height: 18px;
}
.metrics b {
  display: block;
  color: #f4f6fc;
  font-size: 34px;
  line-height: 41px;
  margin-top: 22px;
}
.current p {
  margin: 24px 0 30px;
  line-height: 19px;
  color: #a4acbf;
  max-width: 76%;
}
.current button {
  width: 175px;
  max-width: 100%;
  height: 46px;
}
.current button:first-child {
  width: 279px;
}
.new-season {
  grid-row: 1/3;
  grid-column: 2;
  display: flex;
  flex-direction: column;
  min-height: 824px;
}
.summary {
  margin-top: 48px;
  display: grid;
  gap: 28px;
  font-size: 15px;
  line-height: 18px;
  color: #a4acbf;
  font-weight: 700;
}
.summary b {
  display: block;
  font-size: 18px;
  color: #f4f6fc;
  background: #1c1c24;
  margin-top: 11px;
  padding: 17px 18px;
  line-height: 21px;
  border-radius: 8px;
}
.new-season p {
  margin: 127px 0 69px;
  color: #f9cb65;
  font-size: 15px;
  line-height: 18px;
  font-weight: 700;
}
.new-season button {
  height: 46px;
}
.archive {
  min-height: 320px;
}
.archive-row {
  display: grid;
  grid-template-columns: 24% 46% 30%;
  padding: 20px 0;
  border-bottom: 1px solid #27272f;
  overflow-wrap: anywhere;
}
.archive-row:first-of-type {
  margin-top: 44px;
  color: #a4acbf;
  font-size: 15px;
  font-weight: 700;
}
.archive p {
  margin-top: 30px;
}
@media (min-width: 1200px) {
  .season-head {
    margin-top: calc(36px - min(2.6vw, 50px));
    min-height: 152px;
  }
  .season-head h1 {
    font-size: 55px;
    line-height: 67px;
    margin: 14px 0 12px;
  }
  .season-head b {
    position: absolute;
    top: 56px;
    right: 0;
    width: 200px;
  }
}
@media (max-width: 1300px) {
  .season-grid {
    grid-template-columns: 1fr;
  }
  .new-season {
    grid-area: 2/1;
    min-height: 0;
  }
  .new-season p {
    margin: 36px 0;
  }
  .summary {
    margin-top: 24px;
  }
  .archive {
    min-height: 0;
  }
}
@media (max-width: 740px) {
  .season-grid section,
  .season-grid .current {
    padding: 22px 18px;
    min-height: 0;
  }
  .current strong {
    line-height: 1.15;
    margin: 24px 0;
  }
  .current img {
    height: 130px;
  }
  .metrics {
    width: 100%;
    font-size: 13px;
  }
  .current p {
    max-width: 100%;
  }
  .season-head b {
    display: block;
    margin-top: 10px;
  }
  .archive-row {
    font-size: 13px;
    gap: 6px;
    grid-template-columns: 1fr 1fr 50px;
  }
}
</style>
