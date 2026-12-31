<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { AdminPlayer, PlayerChange } from '@pzw/shared';
import { useAuth } from '../../stores/auth';
import { decimal, moment, platforms } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseTable from '../base/BaseTable.vue';

// Read-only details behind the player form: manual changes or chat accounts.
const props = defineProps<{ view: 'history' | 'accounts'; id: string; nick: string }>();
defineEmits<{ close: [] }>();
const auth = useAuth();
const changes = ref<PlayerChange[]>();
const accounts = ref<AdminPlayer['accounts']>();
const failed = ref(false);

const rows = computed(() =>
  (changes.value ?? []).flatMap(({ id, date, before, after }) =>
    [
      ['MMR', decimal(before.mmr), decimal(after.mmr)] as const,
      ['Dewiacja', decimal(before.deviation), decimal(after.deviation)] as const,
      ['Rasa', before.race, after.race] as const,
    ]
      .filter(([, from, to]) => from !== to)
      .map(([field, from, to]) => ({ id: id + field, date: moment(date), field, from, to })),
  ),
);

async function load() {
  failed.value = false;
  try {
    if (props.view === 'history') changes.value = await auth.playerChanges(props.id);
    else accounts.value = (await auth.players()).find((row) => row.id === props.id)?.accounts ?? [];
  } catch {
    failed.value = true;
  }
}

onMounted(load);
</script>
<template>
  <BaseDialog
    class="panel-dialog details-dialog"
    :title="view === 'history' ? 'Historia zmian gracza' : 'Powiązane konta'"
    @close="$emit('close')"
  >
    <small>{{ nick }}　/　{{ view === 'history' ? 'Zmiany ręczne' : 'Czat' }}</small>
    <div v-if="failed">
      <p role="alert">Nie udało się pobrać danych.</p>
      <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
    </div>
    <p v-else-if="!changes && !accounts" role="status">Ładowanie…</p>
    <template v-else-if="view === 'history'">
      <p v-if="!rows.length">Brak ręcznych zmian.</p>
      <BaseTable v-else :headers="['Data', 'Pole', 'Zmiana']">
        <tr v-for="row in rows" :key="row.id">
          <td>{{ row.date }}</td>
          <td>{{ row.field }}</td>
          <td>{{ row.from }} → {{ row.to }}</td>
        </tr>
      </BaseTable>
    </template>
    <template v-else>
      <p v-if="!accounts?.length">
        Brak kont. Konto zapisze się samo, gdy dodasz gracza ze zgłoszenia z czatu.
      </p>
      <ul v-else>
        <li v-for="account in accounts" :key="account.platform + account.url">
          <b>{{ platforms[account.platform] }}</b>
          <a :href="account.url" target="_blank" rel="noopener noreferrer">{{ account.handle }}</a>
        </li>
      </ul>
    </template>
    <BaseButton @click="$emit('close')">Zamknij</BaseButton>
  </BaseDialog>
</template>
<style scoped>
.details-dialog {
  width: min(766px, 94vw);
}
li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid #27272f;
}
a {
  color: var(--color-accent);
}
</style>
