<script setup lang="ts">
import { computed, ref } from 'vue';
import type { AdminSignup, QueuePlayer } from '@pzw/shared';
import { platforms } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';

// With a signup the dialog links its chat account to the found player instead of adding one.
const props = defineProps<{
  signup?: AdminSignup | null;
  players: QueuePlayer[] | null;
  failed?: boolean;
  busy: boolean;
  error: string;
}>();
const emit = defineEmits<{
  close: [];
  add: [playerId: string];
  create: [nick: string];
  retry: [];
}>();
const search = ref('');
const picked = ref<QueuePlayer>();
const open = ref(false);
const active = ref(0);

function normalize(text: string) {
  return text.trim().toLocaleLowerCase('pl');
}

const text = computed(() => normalize(search.value));
const matches = computed(() =>
  text.value
    ? (props.players ?? [])
        .filter((p) => normalize(p.nick).includes(text.value))
        .sort(
          (a, b) =>
            Number(normalize(b.nick) === text.value) - Number(normalize(a.nick) === text.value),
        )
        .slice(0, 6)
    : [],
);
const exact = computed(() => matches.value.filter((p) => normalize(p.nick) === text.value));
const selected = computed(
  () =>
    picked.value ??
    (exact.value.length === 1 && !blocked(exact.value[0]!) ? exact.value[0] : undefined),
);
// Nobody has this nickname yet, so it may become a new profile.
const fresh = computed(() => !!props.players && !!text.value && !exact.value.length);
const options = computed(() => [
  ...matches.value.map((player) => ({ player, disabled: blocked(player) })),
  ...(fresh.value && !props.signup ? [{ player: null, disabled: false }] : []),
]);
const expanded = computed(
  () => open.value && !props.busy && !props.failed && options.value.length > 0,
);

function blocked(player: QueuePlayer) {
  return player.queued && !props.signup;
}

function type() {
  picked.value = undefined;
  open.value = true;

  active.value = Math.max(
    0,
    options.value.findIndex((row) => !row.disabled),
  );
}

function pick(option = options.value[active.value]) {
  if (!option || option.disabled || props.busy) return;
  open.value = false;
  if (!option.player) {
    emit('create', search.value.trim());
    return;
  }
  picked.value = option.player;
  search.value = option.player.nick;
}

function move(step: number) {
  if (!expanded.value) {
    open.value = true;
    return;
  }
  const count = options.value.length;
  let next = active.value;
  do next = (next + step + count) % count;
  while (options.value[next]!.disabled && next !== active.value);
  active.value = next;
}

// Enter first chooses from the open list and only then submits the form.
function enter(event: KeyboardEvent) {
  if (!expanded.value) return;
  event.preventDefault();
  pick();
}

function escape(event: KeyboardEvent) {
  if (!expanded.value) return;
  event.preventDefault();
  open.value = false;
}

function submit() {
  if (!props.busy && selected.value) emit('add', selected.value.id);
}
</script>
<template>
  <BaseDialog
    class="panel-dialog queue-dialog"
    :title="signup ? 'Połącz z graczem' : 'Dodaj do kolejki'"
    @close="!busy && emit('close')"
  >
    <form @submit.prevent="submit">
      <p v-if="signup" class="account">
        <b>{{ platforms[signup.platform] }}　/　{{ signup.nick }}</b>
        To konto zostanie dopisane do wybranego gracza.
      </p>
      <div class="field">
        <BaseInput
          v-model="search"
          :label="signup ? 'Gracz' : 'Zawodnik'"
          name="search"
          placeholder="Wpisz nick"
          autocomplete="off"
          maxlength="60"
          autofocus
          role="combobox"
          aria-autocomplete="list"
          aria-controls="player-options"
          :aria-expanded="expanded"
          :aria-activedescendant="expanded ? 'player-option-' + active : undefined"
          :disabled="busy"
          @input="type"
          @focus="open = !picked"
          @blur="open = false"
          @keydown.down.prevent="move(1)"
          @keydown.up.prevent="move(-1)"
          @keydown.enter="enter"
          @keydown.esc="escape"
        />
        <ul v-show="expanded" id="player-options" role="listbox" aria-label="Gracze">
          <li
            v-for="(option, i) in options"
            :id="'player-option-' + i"
            :key="option.player?.id ?? 'new'"
            role="option"
            :class="{ create: !option.player }"
            :aria-selected="i === active"
            :aria-disabled="option.disabled"
            :title="option.disabled ? 'Już na liście' : undefined"
            @mousedown.prevent
            @mousemove="!option.disabled && (active = i)"
            @click="pick(option)"
          >
            {{ option.player ? option.player.nick : '+ Nowy gracz „' + search.trim() + '”' }}
          </li>
        </ul>
      </div>
      <div class="hint" aria-live="polite">
        <template v-if="failed">
          <p role="alert">Nie udało się pobrać graczy.</p>
          <BaseButton class="mt-4" @click="emit('retry')">Spróbuj ponownie</BaseButton>
        </template>
        <p v-else-if="!players">Ładowanie graczy…</p>
        <p v-else-if="!text && !players.length">Nie ma jeszcze graczy.</p>
        <p v-else-if="signup && fresh && !matches.length">Nie ma takiego gracza.</p>
        <p v-else-if="!selected && exact[0]?.queued && !signup">
          {{ exact[0].nick }} jest już na liście.
        </p>
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">{{
          signup ? 'Wróć' : 'Anuluj'
        }}</BaseButton><BaseButton
          type="submit"
          tone="primary"
          :busy="busy"
          :disabled="busy || !selected"
          >{{ signup ? 'Połącz z graczem' : 'Dodaj do kolejki' }}</BaseButton
        >
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
/* The list may reach below the dialog instead of scrolling inside it. */
.queue-dialog {
  width: min(620px, 94vw);
  overflow: visible;
}
.queue-dialog :deep(.p-6) {
  padding: 46px 28px 31px;
}
.queue-dialog :deep(input) {
  margin-top: 10px;
}
.account {
  margin-bottom: 26px;
  font-size: 15px;
}
.account b {
  display: block;
  margin-bottom: 6px;
  color: var(--color-accent);
  overflow-wrap: anywhere;
}
.field {
  position: relative;
}
ul {
  position: absolute;
  z-index: 1;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  max-height: 264px;
  padding: 6px;
  overflow-y: auto;
  border: 1px solid #3a3650;
  border-radius: 10px;
  background: #1f1d2b;
  box-shadow: 0 16px 40px rgb(0 0 0 / 55%);
}
li {
  padding: 10px 12px;
  border-radius: 7px;
  font-size: 16px;
  font-weight: 700;
  overflow-wrap: anywhere;
  cursor: pointer;
}
li[aria-selected='true'] {
  background: #332b4d;
}
li[aria-disabled='true'] {
  opacity: 0.4;
  cursor: not-allowed;
}
.create {
  color: var(--color-accent);
}
.hint {
  min-height: 46px;
  padding-top: 14px;
  font-size: 15px;
}
.queue-dialog .actions {
  margin-top: 24px;
}
.actions button {
  flex: 0 1 150px;
}
.actions button:last-child {
  flex-basis: 277px;
}
</style>
