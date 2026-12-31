<script setup lang="ts">
import { ref, onMounted } from 'vue';
import type { LeagueMap, MapInput } from '@pzw/shared';
import { useAuth } from '../stores/auth';
import BaseButton from '../components/base/BaseButton.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import MapDialog from '../components/shared/MapDialog.vue';
import MapWheel from '../components/shared/MapWheel.vue';
const auth = useAuth();
const maps = ref<LeagueMap[]>([]);
const season = ref('');
const loading = ref(true);
const failed = ref(false);
const busy = ref(false);
const mode = ref<'form' | 'wheel' | 'remove'>();
const selected = ref<LeagueMap | null>(null);
const error = ref('');

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    maps.value = await auth.maps();
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  void load();

  void auth
    .seasonPanel()
    .then((panel) => {
      season.value = panel.active?.name ?? '';
    })
    .catch(() => {});
});

function open(action: 'form' | 'wheel' | 'remove', map: LeagueMap | null = null) {
  selected.value = map;
  error.value = '';
  mode.value = action;
}

async function save(input: MapInput) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const row = await auth.saveMap(input, selected.value?.id);
    if (selected.value) maps.value = maps.value.map((m) => (m.id === row.id ? row : m));
    else maps.value.push(row);
    mode.value = undefined;
  } catch (e) {
    error.value =
      e instanceof Error && e.message === 'conflict'
        ? 'Mapa o tej nazwie już istnieje.'
        : 'Nie udało się zapisać mapy. Spróbuj ponownie.';
  } finally {
    busy.value = false;
  }
}

async function remove() {
  if (busy.value || !selected.value) return;
  const id = selected.value.id;
  busy.value = true;
  try {
    await auth.removeMap(id);

    maps.value = maps.value.filter((m) => m.id !== id);

    mode.value = undefined;
  } catch {
    error.value = 'Nie udało się usunąć mapy. Spróbuj ponownie.';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <header class="maps-head">
    <div>
      <small>{{ season ? season + '　/　' : '' }}Panel streamera</small>
      <h1>Mapy</h1>
      <p>Biblioteka map　/　Wszystkie mapy biorą udział w losowaniu</p>
    </div>
    <div class="commands">
      <BaseButton :disabled="!maps.length || loading || failed" @click="open('wheel')"
        >Testuj koło</BaseButton
      >
      <BaseButton tone="primary" :disabled="loading || failed" @click="open('form')"
        >+ Dodaj mapę</BaseButton
      >
    </div>
  </header>
  <section v-if="loading" role="status">Ładowanie map…</section>
  <section v-else-if="failed">
    <p role="alert">Nie udało się pobrać map.</p>
    <BaseButton @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <div class="library" v-else>
    <section v-for="map in maps" :key="map.id">
      <button
        v-if="map.image"
        class="photo"
        :aria-label="'Edytuj mapę ' + map.name"
        @click="open('form', map)"
      >
        <img :src="map.image" :alt="map.name" /><span>Edytuj mapę</span>
      </button>
      <div v-else class="photo">
        <p>Brak miniatury</p>
        <BaseButton @click="open('form', map)">Dodaj zdjęcie</BaseButton>
      </div>
      <div class="details">
        <h2>
          <button @click="open('form', map)" :title="'Edytuj mapę ' + map.name">
            {{ map.name }}
          </button>
        </h2>
        <span>W puli</span><button @click="open('remove', map)">Usuń mapę</button>
      </div>
    </section>
    <button class="add" @click="open('form')">
      <b>+</b><span>Dodaj mapę</span>
      <p>Nazwa i miniatura</p>
    </button>
  </div>
  <MapDialog
    v-if="mode === 'form'"
    :map="selected"
    :error="error"
    :busy="busy"
    @save="save"
    @close="mode = undefined"
  />
  <MapWheel v-if="mode === 'wheel'" :maps="maps" @close="mode = undefined" />
  <ConfirmDialog
    v-if="mode === 'remove' && selected"
    title="Usuń mapę"
    action="Usuń mapę"
    @close="!busy && (mode = undefined)"
    @confirm="remove"
  >
    <p class="break-words">Usunąć „{{ selected.name }}” z biblioteki i kolejnych losowań?</p>
    <p role="alert" v-if="error">{{ error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.maps-head,
.commands,
.details {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.maps-head p {
  font-size: 18px;
}
.commands button {
  height: 46px;
  min-width: 160px;
}
.commands button:last-child {
  width: min(250px, 100%);
}
.library {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 372px), 1fr));
  gap: 24px 20px;
}
.library section,
.add {
  background: var(--color-panel);
  padding: 14px 17px 0;
  border-radius: 14px;
  min-width: 0;
}
.photo,
.add {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 22px;
}
.photo {
  position: relative;
  overflow: hidden;
  background: #1a1a23;
  border-radius: 12px;
  width: 100%;
  aspect-ratio: 469/291;
  font-weight: 700;
  font-size: 18px;
}
.photo img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.photo span {
  position: absolute;
  background: #09090de6;
  padding: 10px 24px;
  border-radius: 8px;
  opacity: 0;
}
.photo:is(:hover, :focus-visible) span {
  opacity: 1;
}
.photo button {
  width: min(185px, 100%);
  font-size: 16px;
}
.details {
  min-height: 85px;
  gap: 12px 24px;
  padding: 12px 7px;
  font-size: 15px;
  font-weight: 700;
}
.details h2 {
  flex: 1;
  min-width: 110px;
  margin: 0;
}
.details h2 button {
  text-align: left;
  overflow-wrap: anywhere;
  max-width: 100%;
}
.details h2 button:hover {
  color: var(--color-accent);
}
.details span {
  color: #63dab2;
}
.details > button {
  color: #ff8186;
}
.add {
  min-height: 280px;
  padding: 32px;
  gap: 16px;
}
.add:hover {
  background: #191526;
}
.add b {
  font-size: 56px;
  line-height: 1;
  color: var(--color-accent);
}
.add span,
.details h2 {
  font-size: 24px;
  font-weight: 700;
}
.add p {
  font-size: 17px;
}
@media (min-width: 1200px) {
  .maps-head {
    margin-top: calc(36px - min(2.6vw, 50px));
    min-height: 152px;
    line-height: normal;
    align-items: flex-start;
  }
  .maps-head h1 {
    font-size: 55px;
    line-height: 67px;
    margin: 14px 0 12px;
  }
  .commands {
    margin-top: 41px;
  }
}
@media (min-width: 1550px) {
  .library {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}
@media (max-width: 680px) {
  .commands {
    width: 100%;
    gap: 8px;
  }
  .commands button {
    min-width: 0;
    flex: 1;
    padding: 8px;
    font-size: 14px;
  }
  .details {
    gap: 8px;
  }
  .details h2 {
    font-size: 18px;
  }
  .details span,
  .details > button {
    font-size: 13px;
  }
}
</style>
