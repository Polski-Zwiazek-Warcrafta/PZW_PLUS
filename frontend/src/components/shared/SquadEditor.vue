<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { Candidate, SquadEditor } from '@pzw/shared';
import { decimal, pad, platforms, plural } from '../../text';
import BaseButton from '../base/BaseButton.vue';

const props = defineProps<{ editor: SquadEditor; busy?: boolean; error?: string }>();
const emit = defineEmits<{
  select: [playerId: string, selected: boolean];
  arrange: [order: string[] | null];
  create: [signupId: string];
  approve: [accept: boolean];
  cancel: [];
  remove: [];
}>();

const free = computed(() => props.editor.candidates.filter((row) => !row.takenBy));
const taken = computed(() => props.editor.candidates.filter((row) => row.takenBy));
const count = computed(() => props.editor.teamA.length + props.editor.teamB.length);
const heavy = computed(() => props.editor.balance?.level === 'heavy');
const status = computed(() => {
  const balance = props.editor.balance;
  if (!balance) {
    return {
      look: 'incomplete',
      title: 'Brakuje graczy: ' + (6 - count.value),
      text: 'Ocena pojawi się po wybraniu całej szóstki.',
    };
  }
  if (balance.level === 'heavy') {
    return {
      look: 'heavy',
      title: 'Duża przewaga ' + balance.side,
      text: 'Zmień skład lub zatwierdź mimo przewagi.',
    };
  }
  return {
    look: balance.level,
    title: balance.level === 'light' ? 'Lekka przewaga ' + balance.side : 'Można grać',
    text: 'Skład gotowy do zatwierdzenia.',
  };
});
const teams = computed(
  () =>
    [
      ['A', props.editor.teamA],
      ['B', props.editor.teamB],
    ] as const,
);

function locked(row: Candidate) {
  return !row.selected && count.value >= 6;
}

// The first click picks a player, the second one on the other side swaps both.
const picked = ref<string>();
const complete = computed(() => count.value === 6);

watch(
  () => [...props.editor.teamA, ...props.editor.teamB].map((player) => player.id).join(),
  () => (picked.value = undefined),
);

function swap(id: string) {
  const order = [...props.editor.teamA, ...props.editor.teamB].map((player) => player.id);
  const from = order.indexOf(picked.value ?? '');
  const to = order.indexOf(id);
  if (picked.value === id) picked.value = undefined;
  else if (from < 0 || from < 3 === to < 3) picked.value = id;
  else {
    [order[from], order[to]] = [order[to]!, order[from]!];
    emit('arrange', order);
  }
}

function toggle(row: Candidate) {
  if (row.playerId && !locked(row)) emit('select', row.playerId, !row.selected);
}
</script>
<template>
  <div class="editor">
    <header class="head">
      <div>
        <small>Lobby{{ editor.map ? '　/　' + editor.map.name : '' }}</small>
        <h1>{{ editor.isNew ? 'Wybór graczy' : 'Edycja Lobby ' + pad(editor.number) }}</h1>
      </div>
      <BaseButton class="cancel" :disabled="busy" @click="emit('cancel')">{{
        editor.isNew ? 'Anuluj wybór' : 'Anuluj zmiany'
      }}</BaseButton>
    </header>
    <section class="queue">
      <header>
        <h2>Zgłoszenia</h2>
        <b>{{
          editor.isNew
            ? plural(free.length, 'wolna osoba', 'wolne osoby', 'wolnych osób')
            : plural(count, 'osoba', 'osoby', 'osób') + ' w składzie'
        }}</b>
      </header>
      <div class="scroll" tabindex="0" role="region" aria-label="Zgłoszenia">
        <table>
          <thead>
            <tr>
              <th scope="col"><span class="sr-only">Wybór</span></th>
              <th scope="col">Zawodnik</th>
              <th scope="col">Rasa</th>
              <th scope="col">Gry</th>
              <th scope="col">Win ratio</th>
              <th scope="col">MMR</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="row in free"
              :key="row.playerId ?? row.signupId ?? row.nick"
              :class="{ selected: row.selected, locked: locked(row) }"
              @click="toggle(row)"
            >
              <td>
                <button
                  v-if="row.playerId"
                  class="check"
                  role="checkbox"
                  :aria-checked="row.selected"
                  :aria-label="'Wybierz ' + row.nick"
                  :disabled="locked(row)"
                  @click.stop="toggle(row)"
                >
                  {{ row.selected ? '✓' : '' }}
                </button>
              </td>
              <td>
                <b>{{ row.nick }}</b><small v-if="row.platform !== 'manual'">{{
                  platforms[row.platform]
                }}</small>
              </td>
              <template v-if="row.playerId">
                <td>
                  <span v-if="row.race" class="race-name" :data-race="row.race">{{
                    row.race
                  }}</span>
                </td>
                <td>{{ row.games }}</td>
                <td>{{ row.winRatio === null ? '—' : row.winRatio + '%' }}</td>
                <td>{{ row.mmr === null ? '—' : decimal(row.mmr) }}</td>
              </template>
              <td v-else colspan="4" class="fresh">
                <span>Nowy</span>
                <button
                  v-if="row.signupId"
                  :disabled="busy"
                  :aria-label="'Dodaj gracza ' + row.nick"
                  @click.stop="emit('create', row.signupId)"
                >
                  Dodaj
                </button>
              </td>
            </tr>
            <tr v-if="!free.length" class="none">
              <td colspan="6">Brak wolnych graczy. Dodaj zgłoszenia lub zwolnij inne lobby.</td>
            </tr>
          </tbody>
          <tbody v-if="taken.length" class="taken">
            <tr class="split">
              <th colspan="6" scope="rowgroup">Niedostępni</th>
            </tr>
            <tr v-for="row in taken" :key="row.playerId ?? row.nick">
              <td></td>
              <td>
                <b>{{ row.nick }}</b><small v-if="row.platform !== 'manual'">{{
                  platforms[row.platform]
                }}</small>
              </td>
              <td colspan="4">Zajęty w Lobby {{ pad(row.takenBy!) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <section class="squad">
      <header>
        <h2>Podgląd 3v3</h2>
        <b>{{ editor.map?.name ?? 'Mapa do wylosowania' }}</b>
      </header>
      <div class="status" :class="status.look" role="status">
        <div>
          <strong>{{ status.title }}</strong>
          <p>{{ status.text }}</p>
        </div>
        <i>{{ count }}/6</i>
      </div>
      <div class="teams">
        <section v-for="[side, players] in teams" :key="side" :class="'team-' + side">
          <h3>Drużyna {{ side }}</h3>
          <ul>
            <li v-for="n in 3" :key="n">
              <button
                v-if="players[n - 1]"
                type="button"
                class="player"
                :class="{ picked: picked === players[n - 1]!.id }"
                :aria-pressed="picked === players[n - 1]!.id"
                :aria-label="'Zamień miejsce: ' + players[n - 1]!.nick"
                :title="complete ? 'Zamień z graczem drugiej drużyny' : undefined"
                :disabled="!complete || busy"
                @click="swap(players[n - 1]!.id)"
              >
                <span class="who">
                  <b>{{ players[n - 1]!.nick }}</b>
                  <span class="race-name" :data-race="players[n - 1]!.race">{{
                    players[n - 1]!.race
                  }}</span>
                </span>
                <b class="mmr">{{ decimal(players[n - 1]!.mmr) }} MMR</b>
                <i v-if="complete" aria-hidden="true">⇄</i>
              </button>
              <span v-else class="seat">Wolne miejsce</span>
            </li>
          </ul>
        </section>
      </div>
      <p class="hint" :class="{ active: picked }" aria-live="polite">
        {{
          picked
            ? 'Teraz kliknij gracza z drugiej drużyny.'
            : 'Kliknij gracza z drużyny A i gracza z drużyny B, aby zamienić ich miejscami.'
        }}
      </p>
      <p class="hint">
        Odznacz gracza na liście, aby wybrać zastępcę. Podział ułoży się wtedy od nowa.
      </p>
      <button
        v-if="editor.manual"
        type="button"
        class="automatic"
        :disabled="busy"
        @click="emit('arrange', null)"
      >
        Przywróć automatyczny podział
      </button>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <footer>
        <BaseButton
          v-if="!editor.isNew"
          class="drop"
          tone="danger"
          :disabled="busy"
          @click="emit('remove')"
          >Usuń lobby</BaseButton
        >
        <b v-else-if="!editor.balance">Wybór w toku</b>
        <BaseButton
          class="save"
          :tone="heavy ? 'warning' : 'primary'"
          :disabled="!editor.balance || busy"
          @click="emit('approve', heavy)"
          >{{
            heavy ? 'Graj mimo przewagi' : editor.isNew ? 'Utwórz lobby' : 'Zapisz wybór'
          }}</BaseButton
        >
      </footer>
    </section>
  </div>
</template>
<style scoped>
.editor {
  display: grid;
  grid-template-columns: minmax(0, 696fr) minmax(0, 834fr);
  gap: 20px 24px;
}
.head {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.head small {
  font-size: 15px;
}
.cancel {
  flex: none;
  width: 227px;
  height: 46px;
  padding: 0 12px;
}
.queue,
.squad {
  display: flex;
  flex-direction: column;
  height: max(640px, calc(100dvh - 237px));
  padding: 24px 28px 20px;
  border-radius: 14px;
}
.queue {
  padding: 24px 11px 8px;
}
section > header {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16px;
}
.queue > header {
  padding: 0 17px;
}
h2 {
  margin: 0;
  font-size: 24px;
}
section > header b {
  color: #63dab2;
  font-size: 15px;
}
.squad > header b {
  color: var(--color-accent);
}
.scroll {
  flex: 1;
  margin-top: 16px;
  overflow: auto;
  scrollbar-color: #343442 transparent;
  scrollbar-width: thin;
}
th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--color-panel);
}
td {
  height: 69px;
  padding: 0 12px;
}
td:first-child {
  width: 49px;
}
td b {
  display: block;
  max-width: 200px;
  overflow: hidden;
  font-size: 18px;
  line-height: 22px;
  text-overflow: ellipsis;
}
td small {
  color: #a4acbf;
  font-weight: 400;
  text-transform: none;
}
tbody:first-of-type tr:not(.none) {
  cursor: pointer;
}
tbody:first-of-type tr:not(.none, .selected, .locked):hover {
  background: #17171d;
}
.selected {
  background: #beaaff1a;
}
.locked {
  cursor: not-allowed !important;
}
.locked td:not(:first-child) {
  opacity: 0.55;
}
.check {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 6px;
  background: #1b1b26;
  color: #050507;
  font-weight: 700;
}
.selected .check {
  background: var(--color-accent);
}
.fresh span {
  margin-right: 16px;
  color: #f9cb65;
  font-weight: 700;
}
.fresh button {
  width: 82px;
  height: 32px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-weight: 700;
}
.none td {
  color: #a4acbf;
  white-space: normal;
}
.split th {
  position: static;
  padding-top: 24px;
  text-transform: uppercase;
}
.taken td {
  color: #a4acbf;
}
.status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  min-height: 133px;
  margin-top: 20px;
  padding: 16px 26px;
  border-radius: 13px;
  background: #211b34;
  color: var(--color-accent);
}
.status strong {
  margin: 0 0 8px;
  font-size: 30px;
  font-style: normal;
  font-weight: 700;
  line-height: 36px;
}
.status p {
  font-size: 17px;
}
.status i {
  flex: none;
  font-size: 43px;
  font-weight: 900;
}
.status.even {
  background: #0c2f23;
  color: #82f8b5;
}
.status.light {
  background: #302719;
  color: #f9cb65;
}
.status.heavy {
  background: #351821;
  color: #ff9ba7;
}
.teams {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
  margin: 18px 0 20px;
}
.teams section {
  padding: 18px 20px 8px;
  border-radius: 12px;
  background: #261821;
}
.teams .team-B {
  background: #111b2b;
}
.teams h3 {
  margin: 0;
  color: #ff8186;
  font-size: 19px;
}
.teams .team-B h3 {
  color: #8ec8ff;
}
.teams li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  height: min(86px, 9vh);
  min-height: 60px;
}
.player {
  display: flex;
  align-items: center;
  gap: 12px;
  width: calc(100% + 20px);
  height: calc(100% - 8px);
  margin: 0 -10px;
  padding: 0 10px;
  border-radius: 9px;
  background: none;
  text-align: left;
}
.player:disabled {
  opacity: 1;
  cursor: default;
}
.player:hover:enabled {
  background: #ffffff12;
}
.player.picked {
  background: #beaaff2e;
  outline: 2px solid var(--color-accent);
  outline-offset: -2px;
}
.player i {
  flex: none;
  color: #a4acbf;
  font-style: normal;
}
.player.picked i {
  color: var(--color-accent);
}
.who {
  flex: 1;
  min-width: 0;
}
.who b {
  display: block;
  overflow: hidden;
  font-size: 19px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.who span {
  font-size: 14px;
}
.mmr {
  flex: none;
  color: #a4acbf;
}
.seat {
  color: #a4acbf;
  font-size: 17px;
}
.hint {
  font-size: 15px;
}
.hint.active {
  color: var(--color-accent);
}
.automatic {
  align-self: flex-start;
  height: 36px;
  margin-top: 12px;
  padding: 0 14px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.automatic:hover:enabled {
  filter: brightness(1.25);
}
.error {
  margin-top: 12px;
  color: #ff9595;
}
.squad > footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-top: 20px;
}
.squad > footer b {
  color: var(--color-accent);
  font-size: 15px;
}
.squad > footer button {
  height: 46px;
  padding: 0 12px;
}
.squad > footer .save {
  width: 314px;
  margin-left: auto;
}
.squad > footer .save:disabled {
  opacity: 0.38;
}
.squad > footer .drop {
  width: 230px;
}
@media (max-width: 1300px) {
  .editor {
    grid-template-columns: minmax(0, 1fr);
  }
  .queue {
    height: auto;
    max-height: 70dvh;
  }
  .squad {
    height: auto;
  }
  .teams li {
    height: 64px;
  }
}
@media (max-width: 680px) {
  .head {
    flex-wrap: wrap;
  }
  .cancel {
    width: 100%;
  }
  .squad {
    padding: 18px 14px;
  }
  .status {
    padding: 14px;
  }
  .status strong {
    font-size: 22px;
    line-height: 28px;
  }
  .status i {
    font-size: 30px;
  }
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
