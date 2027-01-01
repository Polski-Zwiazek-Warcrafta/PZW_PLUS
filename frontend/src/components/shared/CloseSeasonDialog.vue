<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { adminFinalsSchema, type AdminFinals } from '@pzw/shared';
import { useAuth } from '../../stores/auth';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';

// Closes a season with the champions taken from the played final.
const props = defineProps<{ id: string; name: string }>();
const emit = defineEmits<{ close: []; closed: [] }>();
const auth = useAuth();
const finals = ref<AdminFinals>();
const failed = ref(false);
const busy = ref(false);
const error = ref('');
const champions = computed(() =>
  finals.value?.champion == null ? undefined : finals.value.teams[finals.value.champion],
);
const score = computed(() => {
  const { A, B } = finals.value?.score ?? { A: 0, B: 0 };
  return Math.max(A, B) + ' : ' + Math.min(A, B);
});

async function load() {
  failed.value = false;
  try {
    finals.value = await auth.adminRequest('finals', adminFinalsSchema);
  } catch {
    failed.value = true;
  }
}

async function confirm() {
  if (busy.value || !champions.value) return;
  busy.value = true;
  error.value = '';
  try {
    await auth.changeSeason(props.id, { action: 'close' });
    emit('closed');
  } catch (e) {
    const reason = e instanceof Error ? e.message : '';
    error.value =
      reason === 'unfinished_finals' || reason === 'conflict'
        ? 'Finały zmieniły się w międzyczasie. Sprawdź wynik w zakładce Finały.'
        : 'Nie udało się zakończyć sezonu. Spróbuj ponownie.';
    if (reason === 'unfinished_finals') void load();
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>
<template>
  <BaseDialog class="panel-dialog" title="Zakończ sezon" @close="!busy && emit('close')">
    <div v-if="failed">
      <p role="alert">Nie udało się pobrać wyniku finału.</p>
      <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
    </div>
    <p v-else-if="!finals" role="status">Ładowanie…</p>
    <p v-else-if="!champions">
      Najpierw rozegraj finał do trzech zwycięstw. Mistrzowie zapiszą się z wyniku w zakładce
      Finały.
    </p>
    <template v-else>
      <small>Mistrzowie　/　{{ name }}</small>
      <h3>{{ champions.name }}</h3>
      <p>{{ champions.players.map((player) => player.nick).join('　/　') }}</p>
      <p>Wynik finału BO5　{{ score }}</p>
      <p>Ranking i mistrzowie od razu trafią do Historii. Wyników nie można już potem zmienić.</p>
    </template>
    <p v-if="error" role="alert">{{ error }}</p>
    <div class="actions">
      <BaseButton :disabled="busy" @click="emit('close')">{{
        champions ? 'Anuluj' : 'Zamknij'
      }}</BaseButton>
      <BaseButton v-if="champions" tone="primary" :busy="busy" @click="confirm"
        >Zakończ sezon</BaseButton
      >
    </div>
  </BaseDialog>
</template>
<style scoped>
h3 {
  margin: 0;
  font-size: 32px;
  font-style: italic;
  font-weight: 900;
  overflow-wrap: anywhere;
}
.actions button:last-child:not(:first-child) {
  flex: 0 1 277px;
}
</style>
