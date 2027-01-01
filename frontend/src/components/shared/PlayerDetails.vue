<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { AdminPlayer, PlayerChange } from '@pzw/shared';
import { useAuth } from '../../stores/auth';
import { decimal, moment, platforms } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseTable from '../base/BaseTable.vue';
import ConfirmDialog from './ConfirmDialog.vue';

// Details behind the player form: manual changes or chat accounts, which can be detached here.
const props = defineProps<{ view: 'history' | 'accounts'; id: string; nick: string }>();
const emit = defineEmits<{ close: []; changed: [players: AdminPlayer[]] }>();
const auth = useAuth();
const changes = ref<PlayerChange[]>();
const accounts = ref<AdminPlayer['accounts']>();
const failed = ref(false);
const target = ref<AdminPlayer['accounts'][number]>();
const busy = ref(false);
const error = ref('');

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

function show(players: AdminPlayer[]) {
  accounts.value = players.find((row) => row.id === props.id)?.accounts ?? [];
}

async function load() {
  failed.value = false;
  try {
    if (props.view === 'history') changes.value = await auth.playerChanges(props.id);
    else show(await auth.players());
  } catch {
    failed.value = true;
  }
}

async function unlink() {
  if (!target.value || busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    const players = await auth.unlinkAccount(props.id, target.value.id);
    show(players);
    target.value = undefined;
    emit('changed', players);
  } catch (e) {
    const reason = e instanceof Error ? e.message : '';
    error.value =
      reason === 'listening'
        ? 'Najpierw zakończ zapisy w zakładce Lobby.'
        : reason === 'taken'
          ? 'To konto gra teraz w lobby. Zapisz wynik albo usuń lobby i spróbuj ponownie.'
          : reason === 'missing_account'
            ? 'To konto jest już odpięte. Otwórz okno ponownie.'
            : 'Nie udało się odpiąć konta. Spróbuj ponownie.';
  } finally {
    busy.value = false;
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
        <li v-for="account in accounts" :key="account.id">
          <b>{{ platforms[account.platform] }}</b>
          <a :href="account.url" target="_blank" rel="noopener noreferrer">{{ account.handle }}</a>
          <button
            type="button"
            :aria-label="`Odepnij konto ${platforms[account.platform]} ${account.handle}`"
            @click="
              error = '';
              target = account;
            "
          >
            Odepnij
          </button>
        </li>
      </ul>
    </template>
    <BaseButton @click="$emit('close')">Zamknij</BaseButton>
  </BaseDialog>
  <ConfirmDialog
    v-if="target"
    title="Odpiąć konto?"
    action="Odepnij konto"
    :busy="busy"
    @close="!busy && (target = undefined)"
    @confirm="unlink"
  >
    <p>
      <b>{{ platforms[target.platform] }}　/　{{ target.handle }}</b> przestanie wskazywać gracza
      {{ nick }}. Następne !join z tego konta pojawi się jako nowe zgłoszenie.
    </p>
    <p class="mt-3">Rozegrane mecze, punkty i MMR zostają przy graczu {{ nick }}.</p>
    <p v-if="error" class="mt-3 error" role="alert">{{ error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.details-dialog {
  width: min(766px, 94vw);
}
li {
  display: grid;
  grid-template-columns: 90px minmax(0, 1fr) auto;
  align-items: center;
  gap: 16px;
  padding: 14px 0;
  border-bottom: 1px solid #27272f;
}
a {
  color: var(--color-accent);
  overflow-wrap: anywhere;
}
li button {
  height: 32px;
  padding: 0 16px;
  border-radius: 7px;
  background: #4a1a27;
  color: #ffa5b4;
  font-size: 14px;
  font-weight: 700;
}
li button:hover {
  filter: brightness(1.25);
}
.error {
  color: #ff9595;
}
</style>
