<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import {
  publicMatchListSchema,
  type MatchList,
  type PublicMatchList,
  type Side,
} from '@pzw/shared';
import { get } from '../api/client';
import { useLive } from '../live';
import { useAuth } from '../stores/auth';
import { decimal, moment, pad, plural, signed } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import PageHead from '../components/shared/PageHead.vue';
import ResultDialog from '../components/shared/ResultDialog.vue';

// The number of a match opened from another page.
const props = defineProps<{ number?: number }>();
const auth = useAuth();
type Match = MatchList['matches'][number] | PublicMatchList['matches'][number];
const data = ref<MatchList | PublicMatchList>();
const failed = ref(false);
const busy = ref(false);
const error = ref('');
const search = ref('');
const selected = ref('');
const list = ref<HTMLElement>();
const details = ref<HTMLElement>();
const winner = ref<Side>();
const undoing = ref(false);
const removing = ref(false);

const matches = computed<Match[]>(() => data.value?.matches ?? []);
// Only the streamer receives this field, so players never see the correction buttons.
const editable = computed(() =>
  data.value && 'editable' in data.value ? data.value.editable : null,
);
let version = 0;

const recorded = computed(() => matches.value.filter((match) => match.winner).length);
const rows = computed(() => {
  const text = search.value.trim().toLowerCase().replace(/^#/, '');
  return matches.value.filter(
    (match) =>
      !text ||
      String(match.number) === text ||
      [match.map, ...match.players.map((p) => p.nick)].some((v) => v.toLowerCase().includes(text)),
  );
});
const match = computed(() => rows.value.find((row) => row.id === selected.value) ?? rows.value[0]);

function squad(row: Match, side: Side) {
  const players: Match['players'][number][] = row.players;
  return players.filter((player) => player.side === side);
}

async function open() {
  selected.value = matches.value.find((row) => row.number === props.number)?.id ?? '';

  if (!selected.value) return;
  await nextTick();
  list.value?.querySelector('.current')?.scrollIntoView({ block: 'nearest' });
  // On narrow screens the details are below the list.
  if (details.value && list.value && details.value.offsetTop > list.value.offsetTop) {
    details.value.scrollIntoView({ block: 'start' });
  }
}

async function load() {
  const attempt = ++version;
  failed.value = false;
  try {
    const result = auth.authenticated
      ? await auth.matches()
      : await get('matches', publicMatchListSchema);
    if (attempt !== version) return;
    // An open dialog must stay with its match when a newer one appears.
    if (undoing.value || removing.value || winner.value) selected.value ||= match.value?.id ?? '';
    data.value = result;
    if (!selected.value) await open();
  } catch {
    if (attempt === version) failed.value = true;
  }
}

watch(
  () => auth.authenticated,
  () => {
    // Never leave ratings on screen after the session ends.
    data.value = undefined;
    undoing.value = false;
    removing.value = false;
    winner.value = undefined;
    error.value = '';
    void load();
  },
  { immediate: true },
);

watch(
  () => props.number,
  () => {
    search.value = '';
    void open();
  },
);

useLive(load);

function close() {
  if (busy.value) return;
  undoing.value = false;
  removing.value = false;
  winner.value = undefined;
  error.value = '';
}

async function save(id: string, change: () => Promise<MatchList>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  selected.value = id;
  try {
    data.value = await change();
    undoing.value = false;
    removing.value = false;
    winner.value = undefined;
  } catch (e) {
    const reason = e instanceof Error ? e.message : '';
    const stale = ['stale_match', 'missing_match', 'conflict'].includes(reason);
    error.value =
      reason === 'no_league_season'
        ? 'Wyniki można zmieniać tylko w fazie ligi.'
        : stale
          ? 'Mecz zmienił się w międzyczasie. Zamknij okno i sprawdź go ponownie.'
          : 'Nie udało się zapisać zmian. Spróbuj ponownie.';
    if (stale) void load();
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <PageHead
    title="Mecze"
    :season="data?.season ?? null"
    :place="auth.authenticated ? 'Panel streamera' : 'Warcraft III　/　3v3'"
  >
    {{
      data
        ? plural(
            recorded,
            'zatwierdzone spotkanie',
            'zatwierdzone spotkania',
            'zatwierdzonych spotkań',
          )
        : 'Historia wyników'
    }}
    <template v-if="data?.matches.length" #actions>
      <input
        v-model="search"
        class="filter"
        type="search"
        aria-label="Filtruj mecze"
        placeholder="Filtruj mecze"
      />
    </template>
  </PageHead>
  <section v-if="failed && !data">
    <p role="alert">Nie udało się pobrać meczów.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!data" role="status">Ładowanie meczów…</section>
  <section v-else-if="!data.matches.length">
    <h2>Brak rozegranych meczów</h2>
    <p>Pierwszy wynik pojawi się tutaj po zatwierdzeniu zwycięzcy w zakładce Lobby.</p>
  </section>
  <div v-else class="matches">
    <section ref="list" class="list">
      <h2>Ostatnie wyniki</h2>
      <div class="scroll" tabindex="0" role="region" aria-label="Ostatnie wyniki">
        <table>
          <thead>
            <tr>
              <th v-for="name in ['Mecz', 'Lobby', 'Mapa', 'Zwycięzca', 'Stan']" :key="name">
                {{ name }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in rows"
              :key="row.id"
              :class="{ current: row.id === match?.id }"
              @click="selected = row.id"
            >
              <td>
                <button
                  :aria-label="'Pokaż mecz #' + row.number"
                  :aria-pressed="row.id === match?.id"
                >
                  #{{ row.number }}
                </button>
              </td>
              <td>{{ pad(row.lobby) }}</td>
              <td>{{ row.map }}</td>
              <td>{{ row.winner ? 'Drużyna ' + row.winner : '—' }}</td>
              <td :class="row.winner ? 'saved' : 'open'">
                {{ row.winner ? 'Zapisany' : 'Bez wyniku' }}
              </td>
            </tr>
            <tr v-if="!rows.length">
              <td colspan="5">Brak pasujących meczów</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section v-if="match" ref="details" class="details">
      <h2>Mecz #{{ match.number }}</h2>
      <b class="place">{{ match.map }}　/　Lobby {{ pad(match.lobby) }}</b>
      <p>{{ moment(match.date) }}</p>
      <div v-for="side in ['A', 'B'] as const" :key="side" class="team">
        <h3 :class="{ won: match.winner === side }">
          Drużyna {{ side }}{{ match.winner === side ? '　/　Zwycięstwo' : '' }}
        </h3>
        <ul>
          <li v-for="player in squad(match, side)" :key="player.nick">
            <b :title="player.nick">{{ player.nick }}</b>
            <template v-if="match.winner">
              <span>{{ signed(player.points) }} pkt</span>
              <template v-if="'before' in player">
                <span>{{ signed(player.after.mmr - player.before.mmr) }} MMR</span>
                <small
                  >Dewiacja {{ decimal(player.before.deviation) }} →
                  {{ decimal(player.after.deviation) }}</small
                >
              </template>
            </template>
            <span v-else class="race-name" :data-race="player.race">{{ player.race }}</span>
          </li>
        </ul>
      </div>
      <footer v-if="editable !== null">
        <p v-if="!editable">Liga jest zamknięta, więc wyników nie można już zmienić.</p>
        <div v-else class="sides">
          <BaseButton v-if="match.winner" class="undo" @click="undoing = true"
            >Cofnij wynik</BaseButton
          >
          <template v-else>
            <BaseButton v-for="side in ['A', 'B'] as const" :key="side" @click="winner = side"
              >Wygrana {{ side }}</BaseButton
            >
          </template>
          <BaseButton class="remove" tone="danger" @click="removing = true">Usuń mecz</BaseButton>
        </div>
      </footer>
    </section>
  </div>
  <ConfirmDialog
    v-if="undoing && match"
    class="panel-dialog undo-dialog"
    title="Cofnij wynik meczu"
    action="Cofnij wynik"
    tone="primary"
    :busy="busy"
    @close="close"
    @confirm="save(match.id, () => auth.setWinner(match!.id, null))"
  >
    <small
      >Mecz #{{ match.number }}　/　{{ match.map
      }}{{ match.winner ? '　/　Wygrana ' + match.winner : '' }}</small
    >
    <h3>Przywrócić mecz bez wyniku?</h3>
    <p>
      Zachowamy składy i mapę. Punkty oraz statystyki zostaną przeliczone wraz z późniejszymi
      meczami tych graczy.
    </p>
    <p>Możesz ponownie wskazać zwycięzcę.</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </ConfirmDialog>
  <ConfirmDialog
    v-if="removing && match"
    class="panel-dialog undo-dialog"
    title="Usuń mecz"
    action="Usuń mecz"
    :busy="busy"
    @close="close"
    @confirm="save(match.id, () => auth.removeMatch(match!.id))"
  >
    <small
      >Mecz #{{ match.number }}　/　{{ match.map
      }}{{ match.winner ? '　/　Wygrana ' + match.winner : '' }}</small
    >
    <h3>Usunąć mecz na zawsze?</h3>
    <p>
      Mecz zniknie z historii. Punkty, MMR i statystyki zostaną przeliczone tak, jakby się nie
      odbył.
    </p>
    <p>Tego nie można cofnąć.</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </ConfirmDialog>
  <ResultDialog
    v-if="winner && match"
    :winner="winner"
    :place="'Mecz #' + match.number + '　/　' + match.map"
    :players="squad(match, winner).map((player) => player.nick)"
    :busy="busy"
    :error="error"
    @close="close"
    @confirm="save(match.id, () => auth.setWinner(match!.id, winner!))"
  />
</template>
<style scoped>
.filter:not([type='checkbox']) {
  width: 250px;
  height: 46px;
  padding: 0 16px;
  font-size: 15px;
  font-weight: 700;
}
.matches {
  display: grid;
  grid-template-columns: minmax(0, 1040fr) minmax(0, 490fr);
  align-items: start;
  gap: 24px;
}
.matches section {
  min-height: calc(100dvh - 274px);
}
.list {
  padding: 28px 14px 14px;
}
.list h2 {
  padding: 0 12px;
}
.scroll {
  max-height: calc(100dvh - 362px);
  min-height: 200px;
  overflow: auto;
  scrollbar-color: #343442 transparent;
  scrollbar-width: thin;
}
.list td {
  height: 65px;
}
/* The map takes all the room left by the short columns, and a long name may wrap. */
.list :is(th, td):nth-child(3) {
  width: 100%;
  min-width: 190px;
  white-space: normal;
  overflow-wrap: anywhere;
}
.list tbody tr {
  cursor: pointer;
}
.list tbody tr:hover,
.current {
  background: #beaaff14;
}
td button {
  font-weight: 700;
}
.saved,
.won {
  color: #63dab2;
}
.open {
  color: #f9cb65;
}
.details {
  display: flex;
  flex-direction: column;
  padding: 28px;
}
.details h2 {
  margin-bottom: 8px;
  font-size: 32px;
}
.place {
  color: var(--color-accent);
}
.team {
  margin-top: 26px;
}
.team h3 {
  margin: 0 0 8px;
  font-size: 20px;
}
.team h3:not(.won) {
  color: #a4acbf;
}
.team li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto 82px;
  gap: 2px 16px;
  align-items: center;
  padding: 10px 0;
  border-bottom: 1px solid #27272f;
}
/* Players see no rating column. */
.team li:not(:has(small)) {
  grid-template-columns: minmax(0, 1fr) auto;
}
.team li b {
  overflow: hidden;
  font-size: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.team li span {
  text-align: right;
  white-space: nowrap;
}
.team li small {
  grid-column: 1 / -1;
  color: #a4acbf;
  font-weight: 400;
  text-transform: none;
}
.details footer {
  display: grid;
  gap: 12px;
  padding-top: 28px;
}
.details footer button {
  height: 46px;
  padding: 0 12px;
}
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
/* Below the two winner buttons the removal takes the whole row. */
.remove:nth-child(3) {
  grid-column: 1 / -1;
}
.undo-dialog {
  width: min(695px, 94vw);
}
.undo-dialog h3 {
  margin: 0;
  font-size: 24px;
}
@media (max-width: 1200px) {
  .matches {
    grid-template-columns: minmax(0, 1fr);
  }
  .matches section {
    min-height: 0;
  }
  .scroll {
    max-height: 50dvh;
  }
}
@media (max-width: 680px) {
  .list :is(th, td):nth-child(3) {
    min-width: 140px;
  }
  .filter:not([type='checkbox']) {
    width: 100%;
  }
  .details {
    padding: 20px 16px;
  }
}
</style>
