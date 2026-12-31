<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { settingsSchema, type Rank, type Settings } from '@pzw/shared';
import { useAuth } from '../../stores/auth';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import ConfirmDialog from './ConfirmDialog.vue';
import RankDialog from './RankDialog.vue';

// Opens the rank list, or a single rank when its abbreviation is given.
const props = defineProps<{ short?: string }>();
const emit = defineEmits<{ close: []; saved: [message: string] }>();
const auth = useAuth();
const data = ref<Settings>();
const failed = ref(false);
const mode = ref<'list' | 'form' | 'remove'>('list');
const selected = ref<Rank | null>(null);
const listed = ref(false);
const busy = ref(false);
const error = ref('');

function open(rank: Rank | null) {
  selected.value = rank;
  error.value = '';
  mode.value = 'form';
}

// The bin in the list skips the form, so cancelling goes back to where the removal started.
function askRemoval(rank: Rank, fromList: boolean) {
  selected.value = rank;
  listed.value = fromList;
  error.value = '';
  mode.value = 'remove';
}

function cancelRemoval() {
  if (busy.value || !selected.value) return;
  if (listed.value) leave();
  else open(selected.value);
}

function leave() {
  error.value = '';
  if (props.short) emit('close');
  else mode.value = 'list';
}

async function load() {
  failed.value = false;
  try {
    data.value = await auth.settings();
    const rank = data.value.ranks.find((row) => row.short === props.short);
    if (rank) open(rank);
  } catch {
    failed.value = true;
  }
}

onMounted(load);

async function store(ranks: Rank[], message: string) {
  if (!data.value || busy.value) return;
  const parsed = settingsSchema.safeParse({
    ...data.value,
    ranks: ranks.sort((a, b) => b.threshold - a.threshold),
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    error.value =
      issue?.code === 'custom'
        ? issue.message
        : 'Podaj nazwę, skrót i próg MMR jako liczbę całkowitą.';
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    data.value = await auth.saveSettings(parsed.data);
    emit('saved', message);
    leave();
  } catch (e) {
    error.value =
      e instanceof Error && e.message === 'conflict'
        ? 'Ustawienia zmieniły się w innej sesji. Odśwież stronę.'
        : 'Nie udało się zapisać rang. Spróbuj ponownie.';
  } finally {
    busy.value = false;
  }
}

function others() {
  return (data.value?.ranks ?? []).filter((rank) => rank !== selected.value);
}

function save(rank: Rank) {
  return store([...others(), rank], 'Zapisano rangę');
}

function remove() {
  return store(others(), 'Usunięto rangę');
}
</script>
<template>
  <BaseDialog
    v-if="mode === 'list'"
    class="panel-dialog ranks-dialog"
    title="Rangi"
    @close="emit('close')"
  >
    <div v-if="failed">
      <p role="alert">Nie udało się pobrać rang.</p>
      <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
    </div>
    <p v-else-if="!data" role="status">Ładowanie rang…</p>
    <template v-else>
      <table>
        <thead>
          <tr>
            <th scope="col">Skrót</th>
            <th scope="col">Nazwa</th>
            <th scope="col">Od MMR</th>
            <th><span class="sr-only">Akcje</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="rank in data.ranks" :key="rank.short">
            <td>
              <b><img v-if="rank.image" :src="rank.image" alt="" />{{ rank.short }}</b>
            </td>
            <td>{{ rank.name }}</td>
            <td>{{ rank.threshold }}</td>
            <td>
              <div class="row-actions">
                <button class="edit" :aria-label="'Edytuj rangę ' + rank.short" @click="open(rank)">
                  Edytuj
                </button>
                <button
                  v-if="data.ranks.length > 1"
                  class="bin"
                  :aria-label="'Usuń rangę ' + rank.short"
                  title="Usuń rangę"
                  @click="askRemoval(rank, true)"
                >
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <BaseButton class="add" tone="primary" @click="open(null)">+ Dodaj rangę</BaseButton>
    </template>
  </BaseDialog>
  <RankDialog
    v-else-if="mode === 'form'"
    :rank="selected"
    :busy="busy"
    :error="error"
    :removable="(data?.ranks.length ?? 0) > 1"
    @save="save"
    @remove="selected && askRemoval(selected, false)"
    @close="leave"
  />
  <ConfirmDialog
    v-else-if="selected"
    class="panel-dialog"
    title="Usuń rangę"
    action="Usuń rangę"
    :busy="busy"
    @close="cancelRemoval"
    @confirm="remove"
  >
    <p>Usunąć rangę „{{ selected.name }}”? Gracze dostaną rangę według pozostałych progów.</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.ranks-dialog {
  width: min(780px, 94vw);
}
.ranks-dialog :deep(.p-6) {
  padding: 36px 0 54px;
  gap: 0;
}
.ranks-dialog :deep(.p-6) > :is(p, div) {
  padding: 0 28px;
}
table {
  table-layout: fixed;
  white-space: normal;
}
th,
td {
  height: 90px;
  padding: 0 0 0 28px;
  overflow-wrap: anywhere;
}
th {
  height: 50px;
  font-size: 16px;
}
th:nth-child(1) {
  width: 18%;
}
th:nth-child(2) {
  width: 37.5%;
}
th:nth-child(3) {
  width: 17%;
}
td {
  font-size: 17px;
  color: #cbd2e0;
}
td:last-child {
  padding-right: 40px;
}
tr:last-child td {
  border-bottom: 0;
}
b {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #f4f6fc;
}
img {
  width: 32px;
  height: 32px;
  object-fit: contain;
}
.row-actions {
  display: flex;
  gap: 8px;
}
.edit,
.bin {
  height: 32px;
  border-radius: 8px;
  background: #252331;
  color: var(--color-accent);
  font-weight: 700;
  font-size: 15px;
}
.edit {
  flex: 1;
  min-width: 0;
}
.bin {
  flex: 0 0 32px;
  display: grid;
  place-items: center;
  color: #ff8186;
}
.bin svg {
  width: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}
:is(.edit, .bin):hover {
  filter: brightness(1.25);
}
.add {
  justify-self: end;
  width: min(270px, 90%);
  height: 46px;
  margin: 40px 30px 0;
}
@media (max-width: 680px) {
  th,
  td {
    height: 60px;
    padding-left: 12px;
    font-size: 14px;
  }
  td:last-child {
    padding-right: 12px;
  }
  b {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }
}
</style>
