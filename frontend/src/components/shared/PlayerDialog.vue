<script setup lang="ts">
import { computed, ref } from 'vue';
import {
  playerInputSchema,
  raceSchema,
  type AdminPlayer,
  type AdminSignup,
  type PlayerInput,
} from '@pzw/shared';
import { platforms } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';
import BaseSelect from '../base/BaseSelect.vue';

// A signup without a profile, a signup with one to edit, a profile from the list of players, or only
// a nickname typed by the streamer.
const props = defineProps<{
  signup?: AdminSignup | null;
  profile?: Omit<AdminPlayer, 'accounts'> | null;
  action?: string;
  nick?: string;
  busy: boolean;
  error: string;
}>();
const emit = defineEmits<{ close: []; save: [PlayerInput]; history: []; accounts: []; link: [] }>();
// The old spreadsheet gives newcomers (0–20 games) a deviation of 180. Their MMR was typed by hand,
// around a median of 1000.
const starting = { mmr: 1000, deviation: 180 };
const player = props.profile ?? props.signup?.player;
const nick = ref(player?.nick ?? props.signup?.nick ?? props.nick ?? '');
const race = ref<string>(player?.race ?? '');
const mmr = ref<number | string>(shown((player ?? starting).mmr));
const deviation = ref<number | string>(shown((player ?? starting).deviation));
const warning = ref('');
const account = computed(() => props.signup?.link?.replace(/^https:\/\/(www\.)?/, ''));

// Ratings keep full precision. A field left as shown must not save the rounded value.
function shown(value: number) {
  return Math.round(value);
}

function exact(value: number | string, saved?: number) {
  return saved !== undefined && String(value) === String(shown(saved)) ? saved : value;
}

function submit() {
  if (props.busy) return;
  const parsed = playerInputSchema.safeParse({
    nick: nick.value,
    race: race.value,
    mmr: exact(mmr.value, player?.mmr),
    deviation: exact(deviation.value, player?.deviation),
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0]?.path[0];
    warning.value =
      field === 'nick'
        ? 'Podaj nick do 60 znaków.'
        : field === 'race'
          ? 'Wybierz rasę.'
          : field === 'mmr'
            ? 'Podaj MMR od 0 do 10000.'
            : 'Podaj dewiację od 80 do 1000.';
    return;
  }
  warning.value = '';
  emit('save', parsed.data);
}
</script>
<template>
  <BaseDialog
    class="panel-dialog player-dialog"
    :title="player ? 'Edytuj gracza' : 'Dodaj gracza'"
    @close="!busy && emit('close')"
  >
    <form novalidate @submit.prevent="submit">
      <p v-if="signup" class="account">
        <span>{{ platforms[signup.platform] }}</span>　/　<a
          v-if="signup.link"
          :href="signup.link"
          target="_blank"
          rel="noopener noreferrer"
          >{{ account }}</a
        ><template v-else>{{ signup.nick }}</template>
      </p>
      <div v-if="signup && !player" class="links">
        <button type="button" :disabled="busy" @click="emit('link')">
          Połącz z istniejącym graczem
        </button>
      </div>
      <div v-if="profile" class="links">
        <button type="button" :disabled="busy" @click="emit('history')">Historia zmian</button>
        <button type="button" :disabled="busy" @click="emit('accounts')">Powiązane konta</button>
      </div>
      <BaseInput
        v-model="nick"
        label="Nick w lidze"
        name="nick"
        maxlength="60"
        required
        autofocus
        :disabled="busy"
      />
      <BaseSelect
        v-model="race"
        label="Rasa"
        name="race"
        :options="raceSchema.options"
        placeholder="Wybierz rasę"
        required
        :disabled="busy"
      />
      <div class="rating">
        <BaseInput
          v-model="mmr"
          label="MMR"
          name="mmr"
          type="number"
          min="0"
          max="10000"
          step="any"
          placeholder="Wpisz MMR"
          required
          :disabled="busy"
        />
        <BaseInput
          v-model="deviation"
          label="Dewiacja"
          name="deviation"
          type="number"
          min="80"
          max="1000"
          step="any"
          placeholder="Wpisz dewiację"
          required
          :disabled="busy"
        />
      </div>
      <p v-if="warning || error" role="alert">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton
        ><BaseButton type="submit" tone="primary" :busy="busy">{{
          player ? 'Zapisz zmiany' : (action ?? 'Dodaj do kolejki')
        }}</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.player-dialog :deep(.p-6) {
  padding: 27px 30px 43px;
}
.player-dialog label {
  display: block;
  line-height: 18px;
}
.player-dialog label + label {
  margin-top: 28px;
}
.player-dialog :deep(:is(input, select)) {
  margin-top: 10px;
}
.player-dialog .account {
  margin-bottom: 35px;
  color: var(--color-accent);
  font-size: 15px;
  font-weight: 700;
  line-height: 18px;
}
.account span {
  text-transform: uppercase;
}
.account a:hover {
  text-decoration: underline;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 28px;
}
.links button {
  flex: 0 1 240px;
  height: 32px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.rating {
  display: grid;
  grid-template-columns: minmax(0, 275fr) minmax(0, 285fr);
  gap: 20px;
  margin-top: 26px;
}
.rating label + label {
  margin-top: 0;
}
.actions button {
  flex: 0 1 166px;
}
.actions button:last-child {
  flex-basis: 297px;
}
@media (max-width: 600px) {
  .player-dialog :deep(.p-6) {
    padding: 20px;
  }
}
</style>
