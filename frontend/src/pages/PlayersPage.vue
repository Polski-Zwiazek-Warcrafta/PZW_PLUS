<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { AdminPlayer } from '@pzw/shared';
import { seasonName } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import { decimal, platforms, plural } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import BaseTable from '../components/base/BaseTable.vue';
import PageHead from '../components/shared/PageHead.vue';
import PlayerEditor from '../components/shared/PlayerEditor.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
import Toast from '../components/shared/Toast.vue';

const auth = useAuth();
const players = ref<AdminPlayer[]>();
const season = ref('');
const failed = ref(false);
const search = ref('');
const notice = ref('');
const edited = ref<{ profile: AdminPlayer | null }>();
const rows = computed(() => {
  const text = search.value.trim().toLowerCase();
  return (players.value ?? []).filter((player) =>
    [player.nick, ...player.accounts.map((account) => account.handle)].some((value) =>
      value.toLowerCase().includes(text),
    ),
  );
});

// Two accounts on one platform are shown as "Twitch ×2".
function describe(accounts: AdminPlayer['accounts']) {
  const names = accounts.map((row) => platforms[row.platform]);
  return (
    [...new Set(names)]
      .map((name) => {
        const count = names.filter((other) => other === name).length;
        return count > 1 ? name + ' ×' + count : name;
      })
      .join(', ') || '—'
  );
}

async function load() {
  failed.value = false;
  try {
    players.value = await auth.players();
  } catch {
    failed.value = true;
  }
}

useLive(load);

onMounted(async () => {
  void load();
  season.value = await seasonName();
});

function saved(list: AdminPlayer[]) {
  notice.value = edited.value?.profile ? 'Zmiany zapisane' : 'Gracz dodany';
  players.value = list;
  edited.value = undefined;
}
</script>
<template>
  <PageHead title="Gracze" :season="season">
    {{
      players ? plural(players.length, 'zawodnik', 'zawodników', 'zawodników') + '　/　' : ''
    }}Profile i konta
    <template #actions>
      <BaseButton
        class="add"
        tone="primary"
        :disabled="!players"
        @click="edited = { profile: null }"
        >+ Dodaj gracza</BaseButton
      >
    </template>
  </PageHead>
  <section v-if="failed && !players">
    <p role="alert">Nie udało się pobrać zawodników.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!players" role="status">Ładowanie zawodników…</section>
  <section v-else-if="!players.length">
    <h2>Lista jest pusta</h2>
    <p>Gracze pojawią się tutaj po dodaniu ze zgłoszeń w zakładce Lobby.</p>
  </section>
  <section v-else class="players">
    <header>
      <h2>Zawodnicy</h2>
      <input
        v-model="search"
        type="search"
        aria-label="Szukaj gracza"
        placeholder="Szukaj gracza…"
      />
    </header>
    <BaseTable :headers="['Nick', 'Rasa', 'MMR', 'Dewiacja', 'Konto', 'Profil']">
      <tr v-for="player in rows" :key="player.id">
        <td>
          <b>{{ player.nick }}</b>
        </td>
        <td><RaceBadge :race="player.race" /></td>
        <td>{{ decimal(player.mmr) }}</td>
        <td>{{ decimal(player.deviation) }}</td>
        <td class="account">
          {{ describe(player.accounts) }}
        </td>
        <td>
          <button
            class="edit"
            :aria-label="'Edytuj gracza ' + player.nick"
            @click="edited = { profile: player }"
          >
            Edytuj
          </button>
        </td>
      </tr>
      <tr v-if="!rows.length">
        <td colspan="6">Brak wyników</td>
      </tr>
    </BaseTable>
  </section>
  <PlayerEditor
    v-if="edited"
    :profile="edited.profile"
    @close="edited = undefined"
    @saved="saved"
    @changed="(list) => (players = list)"
  />
  <Toast v-if="notice && !edited" @close="notice = ''">{{ notice }}</Toast>
</template>
<style scoped>
.add {
  width: 249px;
  height: 46px;
  padding: 0 12px;
}
.players > header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}
.players h2 {
  margin: 0;
}
.players input:not([type='checkbox']) {
  width: min(291px, 100%);
  height: 46px;
  margin: 0;
  padding: 0 16px;
}
td {
  height: 61px;
}
.account {
  color: #a4acbf;
}
.edit {
  width: 134px;
  height: 32px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.edit:hover {
  filter: brightness(1.25);
}
</style>
