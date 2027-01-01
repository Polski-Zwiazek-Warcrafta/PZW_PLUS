<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';
import type { AdminSignup, PlayerInput, QueuePlayer, Side, WheelMap } from '@pzw/shared';
import { useAuth } from '../stores/auth';
import { useLobby, type LobbyView } from '../stores/lobby';
import { pad, platforms, plural } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import LobbyCard from '../components/shared/LobbyCard.vue';
import MapWheel from '../components/shared/MapWheel.vue';
import PlayerDialog from '../components/shared/PlayerDialog.vue';
import QueueDialog from '../components/shared/QueueDialog.vue';
import ResultDialog from '../components/shared/ResultDialog.vue';
import SignupControl from '../components/shared/SignupControl.vue';
import SignupList from '../components/shared/SignupList.vue';
import SignupTable from '../components/shared/SignupTable.vue';
import SquadEditor from '../components/shared/SquadEditor.vue';

const auth = useAuth();
const lobby = useLobby();
type Mode = 'queue' | 'player' | 'link' | 'remove' | 'reset' | 'wheel' | 'result' | 'drop';
const mode = ref<Mode>();
const selected = ref<AdminSignup | null>(null);
const nick = ref('');
const candidates = ref<QueuePlayer[] | null>(null);
const candidatesFailed = ref(false);

const wheel = ref<WheelMap[] | null>(null);
const wheelFailed = ref(false);
const target = ref<{ id: string; number: number }>();
const winner = ref<Side>('A');
// The page keeps the state from before a draw until the wheel stops, so it never spoils the result.
const frozen = shallowRef<LobbyView | null>(null);
const view = computed(() => frozen.value ?? lobby.state);

const signups = computed(() => view.value?.signups ?? []);
const lobbies = computed(() => view.value?.lobbies ?? []);
const editor = computed(() => view.value?.editor ?? null);
const map = computed(() => view.value?.round?.map ?? null);
const open = computed(() => view.value?.round?.open === true);
const league = computed(() => view.value?.season?.phase === 'league');
const finished = computed(() => {
  const card = lobbies.value.find((row) => row.id === target.value?.id);
  return card && 'points' in card ? card : undefined;
});
// Only the connected sources are listed, with a reason when one of them does not work.
const sources = computed(() => {
  const rows = [
    { name: 'Twitch', status: view.value?.chat ?? 'off' },
    { name: 'YouTube', status: view.value?.youtube ?? 'off' },
  ].filter((row) => row.status !== 'off');
  if (!rows.length) return [{ label: 'Brak połączonego czatu', offline: true }];
  const problems = {
    off: '',
    connected: '',
    connecting: 'łączenie',
    missing: 'nie znaleziono kanału',
    waiting: 'brak transmisji',
    key: 'brak klucza API',
    quota: 'limit wyczerpany',
  };
  return rows.map(({ name, status }) => ({
    label: name + (problems[status] && ': ' + problems[status]),
    offline: status !== 'connected',
  }));
});

onMounted(() => lobby.connect());

onUnmounted(() => lobby.disconnect());

watch([() => auth.authenticated, open], () => {
  mode.value = undefined;
  frozen.value = null;
});

function show(next: Mode, signup: AdminSignup | null = null) {
  lobby.error = '';
  selected.value = signup;
  nick.value = '';
  mode.value = next;
  if (next === 'queue' || next === 'link') void loadCandidates();
  if (next === 'wheel') void loadWheel();
}

function close() {
  if (lobby.pending) return;
  lobby.error = '';
  mode.value = undefined;
}

async function loadCandidates() {
  candidates.value = null;
  candidatesFailed.value = false;
  try {
    candidates.value = await lobby.players();
  } catch {
    candidatesFailed.value = true;
  }
}

function createByNick(name: string) {
  show('player');
  nick.value = name;
}

async function loadWheel() {
  wheelFailed.value = false;
  try {
    wheel.value = await lobby.wheel();
  } catch {
    wheelFailed.value = true;
  }
}

async function draw() {
  frozen.value = lobby.state;
  const drawn = (await lobby.draw()) ? (lobby.state?.round?.map ?? null) : null;
  if (!drawn || mode.value !== 'wheel') frozen.value = null;
  return drawn;
}

function settle() {
  frozen.value = null;
  void loadWheel();
}

async function refillWheel() {
  if (!(await lobby.refillWheel())) return false;
  await loadWheel();
  return !wheelFailed.value;
}

function closeWheel() {
  frozen.value = null;
  lobby.error = '';
  mode.value = undefined;
}

function act(next: 'result' | 'drop', row: { id: string; number: number }, side: Side = 'A') {
  target.value = { id: row.id, number: row.number };
  winner.value = side;
  show(next);
}

function create(signupId: string) {
  show('player', signups.value.find((row) => row.id === signupId) ?? null);
}

async function finish(change: Promise<boolean>) {
  if (await change) mode.value = undefined;
}

function save(player: PlayerInput) {
  void finish(selected.value ? lobby.savePlayer(selected.value.id, player) : lobby.add({ player }));
}
</script>
<template>
  <section v-if="!view">
    <h1>Lobby</h1>
    <template v-if="lobby.failed">
      <p role="alert">Nie udało się pobrać lobby.</p>
      <BaseButton class="mt-4" @click="lobby.load">Spróbuj ponownie</BaseButton>
    </template>
    <p v-else role="status">Ładowanie lobby…</p>
  </section>
  <SquadEditor
    v-else-if="editor && auth.authenticated"
    :editor="editor"
    :busy="lobby.pending"
    :error="mode ? '' : lobby.error || (lobby.failed ? 'Brak połączenia z serwerem.' : '')"
    @select="(playerId, selected) => lobby.select(editor!.id, playerId, selected)"
    @arrange="lobby.arrange(editor!.id, $event)"
    @create="create"
    @approve="lobby.approve(editor!.id, $event)"
    @cancel="lobby.cancelEdit(editor!.id)"
    @remove="act('drop', editor!)"
  />
  <div v-else class="lobby" :class="{ listening: open && auth.authenticated }">
    <template v-if="auth.authenticated">
      <h1 class="sr-only">Lobby</h1>
      <SignupControl
        :open="open"
        :busy="lobby.pending"
        :disabled="!open && !league"
        @toggle="open ? lobby.close() : lobby.start()"
      />
      <div v-if="open" class="bar">
        <div class="status">
          <small
            >Nasłuchiwanie włączone<span
              v-for="source in sources"
              :key="source.label"
              :class="{ offline: source.offline }"
              >　/　{{ source.label }}</span
            ></small
          >
          <strong>{{ plural(signups.length, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń') }}</strong>
          <p>
            !join　•　dołącz　/　!leave　•　wypisz się　/　Po zamknięciu listę zmienia tylko
            streamer.
          </p>
        </div>
        <BaseButton class="new-lobby" disabled>+ Dodaj lobby</BaseButton>
      </div>
      <div v-else class="bar">
        <div class="round">
          <small v-if="view.round" class="muted"
            >Zapisy zamknięte　/　{{ signups.length ? 'Zarządzanie lobby' : 'Lista pusta' }}</small
          >
          <div v-if="view.round" class="map-card">
            <div>
              <small>Mapa</small>
              <b :title="map?.name">{{ map?.name ?? 'Do wylosowania' }}</b>
            </div>
            <BaseButton tone="primary" :disabled="!league || lobby.pending" @click="show('wheel')"
              >Losuj mapę</BaseButton
            >
          </div>
          <small v-else>Mapa do wylosowania</small>
        </div>
        <BaseButton
          class="reset"
          :disabled="!signups.length || lobby.pending"
          @click="show('reset')"
          >Reset zgłoszeń</BaseButton
        >
        <BaseButton
          class="new-lobby"
          :disabled="!view.round || !league || lobby.pending"
          @click="lobby.addLobby()"
          >+ Dodaj lobby</BaseButton
        >
      </div>
    </template>
    <header v-else class="public">
      <div v-if="view.round" class="map-card">
        <div>
          <small>Mapa</small>
          <b :title="map?.name">{{ map?.name ?? 'Do wylosowania' }}</b>
        </div>
        <img v-if="map?.image" :src="map.image" alt="" />
      </div>
      <small>{{ view.season ? view.season.name + '　/　' : '' }}Warcraft III　/　3v3</small>
      <h1>Lobby</h1>
      <p>
        {{ open ? 'Zapisy otwarte' : 'Zapisy zamknięte' }}　/　{{
          plural(signups.length, 'zgłoszenie', 'zgłoszenia', 'zgłoszeń')
        }}{{
          lobbies.length
            ? '　/　' + plural(lobbies.length, 'aktywne lobby', 'aktywne lobby', 'aktywnych lobby')
            : ''
        }}
      </p>
    </header>

    <p v-if="(lobby.error && !mode) || lobby.failed" role="alert" class="notice">
      {{ lobby.error || 'Brak połączenia. Lista może być nieaktualna.' }}
    </p>

    <template v-if="open && auth.authenticated">
      <section v-if="!signups.length" class="stage wide">
        <span class="command">!join</span>
        <h2>Oczekiwanie na pierwsze zgłoszenie</h2>
        <p>Nowa lista jest pusta. Wcześniejsze mecze trwają bez zmian.</p>
      </section>
      <SignupTable v-else class="wide" :signups="signups" />
    </template>
    <template v-else>
      <SignupList
        :signups="signups"
        :editable="auth.authenticated"
        :busy="lobby.pending || !league"
        @add="show('queue')"
        @edit="show('player', $event)"
        @remove="show('remove', $event)"
      />
      <div v-if="lobbies.length" class="cards">
        <LobbyCard
          v-for="card in lobbies"
          :key="card.id"
          :lobby="card"
          :editable="auth.authenticated"
          :busy="lobby.pending || !league"
          @win="act('result', card, $event)"
          @edit="lobby.edit(card.id)"
          @accept="lobby.accept(card.id)"
          @remove="act('drop', card)"
        />
      </div>
      <section v-else class="stage">
        <img src="../assets/peon.png" alt="" />
        <template v-if="auth.authenticated">
          <template v-if="league">
            <h2>Czas na pierwsze lobby</h2>
            <p v-if="view.round">Kliknij „+ Dodaj lobby” i wybierz sześć osób.</p>
            <p v-else>Włącz zapisy, a następnie zamknij je i wybierz sześć osób.</p>
          </template>
          <template v-else-if="view.season">
            <h2>Trwają finały</h2>
            <p>Zapisy do meczów ligowych są zamknięte.</p>
          </template>
          <template v-else>
            <h2>Najpierw utwórz sezon</h2>
            <p>
              Zapisy ruszą po rozpoczęciu sezonu w zakładce
              <RouterLink to="/sezony">Sezony</RouterLink>.
            </p>
          </template>
        </template>
        <template v-else>
          <h2>{{ open ? 'Zapisy trwają' : 'Brak aktywnych lobby' }}</h2>
          <p>
            {{
              open
                ? 'Napisz !join na czacie transmisji, żeby dołączyć.'
                : 'Składy pojawią się tutaj po ich zatwierdzeniu.'
            }}
          </p>
        </template>
      </section>
    </template>
  </div>

  <QueueDialog
    v-if="mode === 'queue'"
    :players="candidates"
    :failed="candidatesFailed"
    :busy="lobby.pending"
    :error="lobby.error"
    @close="close"
    @retry="loadCandidates"
    @create="createByNick"
    @add="finish(lobby.add({ playerId: $event }))"
  />
  <QueueDialog
    v-if="mode === 'link' && selected"
    :signup="selected"
    :players="candidates"
    :failed="candidatesFailed"
    :busy="lobby.pending"
    :error="lobby.error"
    @close="show('player', selected)"
    @retry="loadCandidates"
    @add="finish(lobby.link(selected.id, $event))"
  />
  <PlayerDialog
    v-if="mode === 'player'"
    :signup="selected"
    :nick="nick"
    :busy="lobby.pending"
    :error="lobby.error"
    @close="close"
    @save="save"
    @link="show('link', selected)"
  />
  <ConfirmDialog
    v-if="mode === 'remove' && selected"
    class="panel-dialog remove-dialog"
    title="Usunąć zgłoszenie?"
    action="Usuń z listy"
    tone="primary"
    :busy="lobby.pending"
    @close="close"
    @confirm="finish(lobby.remove(selected.id))"
  >
    <p class="who">
      {{ selected.nick
      }}<template v-if="selected.platform !== 'manual'"
        >　/　{{ platforms[selected.platform] }}</template
      >
    </p>
    <p>Profil i historia gier pozostaną bez zmian.</p>
    <p v-if="lobby.error" role="alert">{{ lobby.error }}</p>
  </ConfirmDialog>
  <MapWheel
    v-if="mode === 'wheel' && view?.round"
    :maps="wheel"
    :failed="wheelFailed"
    :error="lobby.error"
    :draw="draw"
    @settled="settle"
    :refill="refillWheel"
    @retry="loadWheel"
    @close="closeWheel"
  />
  <ResultDialog
    v-if="mode === 'result' && finished"
    :winner="winner"
    :place="'Lobby ' + pad(finished.number) + (finished.map ? '　/　' + finished.map.name : '')"
    :players="(winner === 'A' ? finished.teamA : finished.teamB).map((player) => player.nick)"
    :points="{ win: finished.points[winner], loss: finished.points.loss }"
    :busy="lobby.pending"
    :error="lobby.error"
    @close="close"
    @confirm="finish(lobby.win(finished.id, winner))"
  />
  <ConfirmDialog
    v-if="mode === 'drop' && target"
    class="panel-dialog drop-dialog"
    :title="'Usunąć Lobby ' + pad(target.number) + '?'"
    action="Usuń lobby"
    :busy="lobby.pending"
    @close="close"
    @confirm="finish(lobby.removeLobby(target.id))"
  >
    <h3>Wybrani gracze wrócą do puli dostępnych zawodników.</h3>
    <p>Bez wyniku, zmian punktów, MMR i dewiacji.</p>
    <p v-if="lobby.error" role="alert">{{ lobby.error }}</p>
  </ConfirmDialog>
  <ConfirmDialog
    v-if="mode === 'reset'"
    class="panel-dialog reset-dialog"
    title="Reset zgłoszeń"
    action="Wyczyść zgłoszenia"
    tone="primary"
    :busy="lobby.pending"
    @close="close"
    @confirm="finish(lobby.reset())"
  >
    <h3>Wyczyścić listę zgłoszonych graczy?</h3>
    <p>Lobby, składy i wyniki pozostaną bez zmian.</p>
    <p v-if="lobby.error" role="alert">{{ lobby.error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.lobby {
  display: grid;
  grid-template-columns: minmax(380px, 433fr) minmax(0, 1100fr);
  gap: 18px 21px;
}
.wide,
.notice,
.public {
  grid-column: 1 / -1;
}
.notice {
  color: #ff9595;
}
.bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 20px;
}
.bar small {
  display: block;
  font-size: 15px;
  line-height: 18px;
}
.round {
  flex: 1;
}
.muted {
  position: absolute;
  top: 1px;
  color: #a4acbf;
}
.bar button {
  padding: 0 12px;
}
.reset {
  width: 237px;
  height: 60px;
  color: #a4acbf;
}
.reset:disabled {
  opacity: 1;
}
.map-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  height: 100px;
  padding: 0 20px;
  border-radius: 14px;
  background: var(--color-panel);
}
.map-card > div {
  min-width: 0;
}
.map-card b {
  display: block;
  margin-top: 6px;
  overflow: hidden;
  font-size: 23px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.bar .map-card button {
  flex: none;
  width: 170px;
  height: 46px;
}
.public .map-card {
  float: right;
  width: min(530px, 50%);
  padding-right: 6px;
}
.map-card img {
  width: 88px;
  height: 88px;
  border-radius: 10px;
  object-fit: cover;
}
.cards {
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-content: start;
  gap: 18px;
}
.drop-dialog {
  width: min(680px, 94vw);
}
.drop-dialog h3 {
  margin: 0;
  font-size: 19px;
}
.drop-dialog :deep(.actions button) {
  flex: 0 1 210px;
}
.drop-dialog :deep(.actions button:last-child) {
  flex-basis: 303px;
}
.new-lobby {
  width: 323px;
  height: 60px;
  background: #2a233d;
  color: var(--color-accent);
}
.new-lobby:disabled {
  opacity: 0.38;
}
.listening .bar {
  align-items: flex-start;
}
.listening .new-lobby {
  width: 298px;
  height: 46px;
  margin-top: 36px;
  background: var(--color-control);
  color: #f4f6fc;
}
.status {
  flex: 1;
  padding: 10px 0 0 7px;
}
.status small {
  color: #63dab2;
}
.status .offline {
  color: #f9cb65;
}
.status strong {
  display: block;
  margin: 21px 0 22px;
  font-size: 38px;
  font-weight: 700;
  line-height: 46px;
}
.status p {
  font-size: 17px;
  line-height: 21px;
}
.lobby > section {
  min-height: calc(100dvh - 228px);
}
.stage {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 154px 24px 40px;
  border-radius: 14px;
  text-align: center;
}
.stage img {
  width: 175px;
  height: 207px;
  object-fit: contain;
  mix-blend-mode: screen;
}
.stage h2 {
  margin: 58px 0 35px;
  font-size: 32px;
  line-height: 39px;
}
.stage p {
  font-size: 19px;
  line-height: 23px;
}
.stage a {
  color: var(--color-accent);
  font-weight: 700;
}
.stage.wide {
  padding-top: 257px;
}
.stage.wide h2 {
  margin: 37px 0 26px;
}
.command {
  color: var(--color-accent);
  font-size: 88px;
  font-weight: 900;
  font-style: italic;
  line-height: 107px;
}
.public p {
  font-size: 18px;
}
.remove-dialog {
  width: min(610px, 94vw);
}
.remove-dialog :deep(.p-6) {
  padding: 45px 28px 31px;
  gap: 0;
}
.remove-dialog p {
  font-size: 16px;
}
.remove-dialog .who {
  margin-bottom: 37px;
  color: var(--color-accent);
  font-size: 15px;
  font-weight: 700;
}
.remove-dialog :deep(.actions) {
  margin-top: 64px;
}
.remove-dialog :deep(.actions button),
.reset-dialog :deep(.actions button) {
  flex: 0 1 150px;
}
.remove-dialog :deep(.actions button:last-child),
.reset-dialog :deep(.actions button:last-child) {
  flex-basis: 277px;
}
.reset-dialog :deep(.p-6) {
  padding: 36px 28px 32px;
  gap: 0;
}
.reset-dialog h3 {
  margin: 0 0 24px;
  font-size: 20px;
}
@media (min-width: 1201px) {
  .lobby {
    margin: calc(28px - min(2.6vw, 50px)) 0 calc(31px - min(2.6vw, 50px));
  }
  .lobby:not(.listening) .bar {
    padding-top: 20px;
  }
  .lobby > .signups {
    max-height: calc(100dvh - 228px);
  }
  .public {
    height: 151px;
    padding-top: 8px;
    line-height: normal;
  }
  .public h1 {
    margin: 14px 0 12px;
    font-size: 55px;
    line-height: 67px;
  }
}
@media (max-width: 1650px) and (min-width: 1201px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 1500px) {
  .reset,
  .new-lobby,
  .listening .new-lobby {
    width: 160px;
  }
  .bar:has(.map-card) {
    gap: 12px;
  }
  .bar:has(.map-card) > button {
    width: 118px;
  }
  .map-card {
    padding: 0 14px;
  }
  .map-card small {
    font-size: 13px;
    white-space: nowrap;
  }
  .bar .map-card button {
    width: 112px;
    padding: 0;
    font-size: 14px;
    white-space: nowrap;
  }
}
@media (max-width: 1200px) {
  .lobby {
    grid-template-columns: minmax(0, 1fr);
  }
  .lobby > section {
    min-height: 0;
  }
  .cards {
    grid-row: 3;
  }
  .stage,
  .stage.wide {
    padding-top: 48px;
  }
  .muted {
    position: static;
    margin-bottom: 8px;
  }
}
@media (max-width: 900px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 680px) {
  .public .map-card {
    float: none;
    width: 100%;
    margin-bottom: 16px;
  }
  .map-card {
    padding-left: 14px;
  }
  .map-card b {
    font-size: 18px;
  }
  .bar .map-card button {
    flex: none;
    width: 130px;
  }
  .bar {
    flex-wrap: wrap;
    gap: 12px;
  }
  .round,
  .status {
    flex-basis: 100%;
  }
  .bar button,
  .listening .bar button {
    flex: 1;
    width: auto;
    height: 46px;
    margin-top: 0;
  }
  .status strong {
    margin: 8px 0;
    font-size: 30px;
  }
  .status p {
    font-size: 15px;
  }
  .stage h2 {
    margin: 24px 0 16px;
    font-size: 24px;
  }
  .stage p {
    font-size: 16px;
  }
}
</style>
