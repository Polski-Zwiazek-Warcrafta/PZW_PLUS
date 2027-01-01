<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import type { FinalsTeamsInput, Side } from '@pzw/shared';
import { useAuth } from '../stores/auth';
import { useFinals } from '../stores/finals';
import { plural } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import BaseTable from '../components/base/BaseTable.vue';
import CloseSeasonDialog from '../components/shared/CloseSeasonDialog.vue';
import PageHead from '../components/shared/PageHead.vue';
import RoundDialog from '../components/shared/RoundDialog.vue';
import TeamsDialog from '../components/shared/TeamsDialog.vue';
import Toast from '../components/shared/Toast.vue';

const auth = useAuth();
const finals = useFinals();
const mode = ref<'teams' | 'round' | 'final' | 'close'>();
const shown = ref(0);
const warning = ref('');
const notice = ref('');

const view = computed(() => finals.state);
// Only the streamer receives the candidates.
const admin = computed(() =>
  view.value && 'candidates' in view.value && auth.authenticated ? view.value : null,
);
const editable = computed(() => admin.value?.phase === 'finals');
const names = computed(() => view.value?.teams.map((team) => team.name) ?? []);
const champion = computed(() => view.value?.champion ?? null);
const round = computed(() => view.value?.rounds[shown.value]);
const sides = computed(() => {
  const game = view.value?.final[0];
  if (!game || !view.value) return null;
  return { A: view.value.teams[game.a]!, B: view.value.teams[game.b]! };
});

const summary = computed(() => {
  const state = view.value;
  if (!state?.teams.length) return 'Turniej TOP graczy ligi';
  const group = state.rounds[0]!.matches;
  const stage =
    champion.value !== null
      ? 'Finał zakończony'
      : state.final.length
        ? 'Faza grupowa zakończona'
        : state.rounds.length > 1
          ? 'Dogrywka, runda ' + (state.rounds.length - 1)
          : 'Faza grupowa w toku';
  return [
    stage,
    plural(state.teams.length, 'drużyna', 'drużyny', 'drużyn'),
    plural(group.length, 'mecz BO1', 'mecze BO1', 'meczów BO1'),
  ].join('　/　');
});

const statuses = {
  playing: 'W grze',
  tied: 'Dogrywka',
  advanced: 'Awans',
  out: 'Koniec',
} as const;

const description = computed(() => {
  const row = round.value;
  if (!row) return '';
  if (!shown.value) return 'Każdy gra z każdym raz. Awansują dwie najlepsze drużyny.';
  const teams = plural(row.teams.length, 'drużyna walczy', 'drużyny walczą', 'drużyn walczy');
  const places = row.slots === 1 ? 'ostatnie miejsce' : 'dwa miejsca';
  return `Runda ${shown.value}　•　${teams} o ${places} w finale.`;
});

const next = computed(() => {
  if (shown.value < (view.value?.rounds.length ?? 0) - 1) return 'Kolejna runda';
  return view.value?.final.length ? 'Wielki finał' : '';
});

function showRound(index: number) {
  finals.error = '';
  warning.value = '';
  shown.value = index;
  mode.value = 'round';
}

function showFinal() {
  finals.error = '';
  warning.value = '';
  mode.value = 'final';
}

// Opens the stage that is being played now.
function showCurrent() {
  if (view.value?.final.length) showFinal();
  else showRound(Math.max(0, (view.value?.rounds.length ?? 1) - 1));
}

function advance() {
  if (shown.value < (view.value?.rounds.length ?? 0) - 1) showRound(shown.value + 1);
  else showFinal();
}

function close() {
  mode.value = undefined;
  finals.error = '';
  warning.value = '';
}

async function saveTeams(input: FinalsTeamsInput) {
  const first = !view.value?.teams.length;
  if (await finals.saveTeams(input)) return;
  close();
  notice.value = first ? 'Spotkania gotowe' : 'Składy zapisane';
}

async function save(id: string, winner: Side | null, discard: boolean) {
  const reason = await finals.setWinner(id, winner, discard);
  warning.value = reason === 'later_results' ? id : '';
  if (reason) return;
  // A correction may remove the tie-break round that is open.
  const last = (view.value?.rounds.length ?? 1) - 1;
  if (shown.value > last) shown.value = last;
}

// A message about the previous step must not come back after the next dialog.
watch(mode, (value) => {
  if (value) notice.value = '';
});

function closed() {
  close();
  notice.value = 'Sezon zapisany w Historii';
  void finals.load();
}

onMounted(finals.connect);

onUnmounted(finals.disconnect);
</script>
<template>
  <PageHead
    title="Finały"
    :season="view?.season ?? null"
    :place="auth.authenticated ? 'Panel streamera' : 'Warcraft III　/　3v3'"
  >
    {{ summary }}
    <template v-if="view?.teams.length" #actions>
      <div class="tools">
        <BaseButton v-if="editable" @click="mode = 'teams'">Składy</BaseButton>
        <BaseButton @click="showRound(0)">Grupa BO1</BaseButton>
        <BaseButton v-if="view.rounds.length > 1" @click="showRound(view.rounds.length - 1)"
          >Dogrywka</BaseButton
        >
        <template v-if="editable">
          <BaseButton :tone="champion === null ? 'secondary' : 'primary'" @click="mode = 'close'"
            >Zakończ sezon</BaseButton
          >
          <BaseButton :tone="champion === null ? 'primary' : 'secondary'" @click="showCurrent">{{
            champion === null ? 'Wpisz wynik' : 'Popraw wynik'
          }}</BaseButton>
        </template>
      </div>
    </template>
  </PageHead>
  <section v-if="finals.failed && !view">
    <p role="alert">Nie udało się pobrać finałów.</p>
    <BaseButton class="mt-4" @click="finals.load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!view" role="status">Ładowanie finałów…</section>
  <section v-else-if="!view.teams.length">
    <template v-if="editable">
      <h2>Wybierz finalistów i ułóż drużyny</h2>
      <p>
        Do finałów weszło TOP {{ admin!.finalists }} rankingu. Ułóż z nich trójki i nadaj im nazwy.
        Nieobecnego możesz zastąpić dowolnym graczem ligi.
      </p>
      <BaseButton class="mt-6" tone="primary" @click="mode = 'teams'">Ułóż drużyny</BaseButton>
    </template>
    <template v-else-if="view.phase === 'finals'">
      <h2>Składy finałowe wkrótce</h2>
      <p>Drużyny i wyniki pojawią się tutaj, gdy streamer ułoży składy.</p>
    </template>
    <template v-else>
      <h2>Finały jeszcze się nie zaczęły</h2>
      <p>Drużyny i wyniki pojawią się tutaj po zakończeniu fazy ligowej.</p>
      <RouterLink v-if="auth.authenticated && view.phase === 'league'" to="/sezony"
        >Zakończ fazę ligową w zakładce Sezony</RouterLink
      >
    </template>
  </section>
  <template v-else>
    <section class="final">
      <small>Wielki finał　/　BO5</small>
      <div v-if="sides && view.score" class="versus">
        <div v-for="side in ['A', 'B'] as const" :key="side" :class="side">
          <h2>{{ sides[side].name }}</h2>
          <p>{{ sides[side].players.map((player) => player.nick).join('　/　') }}</p>
        </div>
        <strong :aria-label="'Wynik ' + view.score.A + ' do ' + view.score.B"
          >{{ view.score.A }} : {{ view.score.B }}</strong
        >
      </div>
      <p v-else>Finalistów poznamy po fazie grupowej.</p>
      <p v-if="champion !== null" class="champion">Mistrzowie: {{ names[champion] }}</p>
    </section>
    <div class="boards">
      <section>
        <h2>Faza grupowa</h2>
        <BaseTable :headers="['Drużyna', 'Skład', 'W', 'L', 'Status']">
          <tr v-for="row in view.standings" :key="row.team">
            <td>
              <b>{{ names[row.team] }}</b>
            </td>
            <td class="muted">
              {{ view.teams[row.team]!.players.map((player) => player.nick).join(' · ') }}
            </td>
            <td>{{ row.wins }}</td>
            <td>{{ row.losses }}</td>
            <td :class="row.status">{{ statuses[row.status] }}</td>
          </tr>
        </BaseTable>
      </section>
      <section>
        <h2>Przebieg finału</h2>
        <p v-if="!view.final.length">Gry pojawią się po wyłonieniu obu finalistów.</p>
        <BaseTable v-else :headers="['Gra', 'Mapa', 'Zwycięzca']">
          <tr v-for="(game, i) in view.final" :key="game.id">
            <td>
              <b>{{ i + 1 }}</b>
            </td>
            <td class="muted">{{ game.map ?? '—' }}</td>
            <td :class="{ winner: game.winner }">
              {{ game.winner ? names[game.winner === 'A' ? game.a : game.b] : '—' }}
            </td>
          </tr>
        </BaseTable>
      </section>
    </div>
  </template>
  <TeamsDialog
    v-if="mode === 'teams' && admin"
    :finalists="admin.finalists"
    :teams="admin.teams"
    :candidates="admin.candidates"
    :busy="finals.pending"
    :error="finals.error"
    @close="close"
    @save="saveTeams"
  />
  <RoundDialog
    v-if="mode === 'round' && round"
    :key="shown"
    :title="(shown ? 'Dogrywka' : 'Faza grupowa') + '　/　BO1'"
    :description="description"
    :teams="names"
    :matches="round.matches"
    :editable="editable"
    :maps="admin?.maps"
    :next="next"
    :busy="finals.pending"
    :error="finals.error"
    :warning="warning"
    @close="close"
    @next="advance"
    @map="finals.setMap"
    @save="save"
  />
  <RoundDialog
    v-if="mode === 'final' && sides"
    title="Wielki finał　/　BO5"
    :description="
      sides.A.name + '　/　' + sides.B.name + '. Wygrywa pierwsza drużyna z trzema grami.'
    "
    :teams="names"
    :matches="view!.final"
    series
    :editable="editable"
    :maps="admin?.maps"
    :busy="finals.pending"
    :error="finals.error"
    :warning="warning"
    @close="close"
    @map="finals.setMap"
    @save="save"
  />
  <CloseSeasonDialog
    v-if="mode === 'close' && admin?.seasonId"
    :id="admin.seasonId"
    :name="admin.season ?? ''"
    @close="close"
    @closed="closed"
  />
  <Toast v-if="notice && !mode" @close="notice = ''">{{ notice }}</Toast>
</template>
<style scoped>
.tools {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.tools button {
  height: 46px;
  min-width: 130px;
  padding: 0 16px;
}
.final {
  min-height: 228px;
  background: #191526;
  text-align: center;
}
.versus {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 16px 24px;
  margin-top: 28px;
}
.versus .A {
  order: 1;
}
.versus strong {
  order: 2;
  color: #ffcb69;
  font-size: clamp(36px, 3vw, 54px);
  font-style: normal;
  letter-spacing: 0.15em;
  white-space: nowrap;
}
.versus .B {
  order: 3;
}
.versus h2 {
  margin-bottom: 14px;
  font-size: clamp(22px, 2vw, 38px);
  font-style: italic;
  font-weight: 900;
  overflow-wrap: anywhere;
}
.final > p {
  margin-top: 28px;
}
.final .champion {
  color: #ffcb69;
  font-weight: 700;
}
.boards {
  display: grid;
  grid-template-columns: minmax(0, 922fr) minmax(0, 608fr);
  align-items: start;
  gap: 24px;
}
td {
  height: 65px;
}
.muted {
  color: #a4acbf;
}
.winner {
  color: var(--color-accent);
  font-weight: 700;
}
.advanced {
  color: #63dab2;
  font-weight: 700;
}
.tied {
  color: #f9cb65;
}
section a {
  display: inline-block;
  margin-top: 16px;
  color: var(--color-accent);
  font-weight: 700;
}
@media (max-width: 1200px) {
  .boards {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 680px) {
  .tools button {
    flex: 1 1 40%;
  }
  .versus {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
