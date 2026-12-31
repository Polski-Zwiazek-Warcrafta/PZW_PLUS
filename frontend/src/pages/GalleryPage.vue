<script setup lang="ts">
import { ref, reactive, computed } from 'vue';
import { raceSchema } from '@pzw/shared';
import { usePreview } from '../stores/preview';
import HeroArt from '../components/shared/HeroArt.vue';
import BaseButton from '../components/base/BaseButton.vue';
import BaseCheckbox from '../components/base/BaseCheckbox.vue';
import BaseInput from '../components/base/BaseInput.vue';
import BaseSelect from '../components/base/BaseSelect.vue';
import BaseTable from '../components/base/BaseTable.vue';
import BaseDialog from '../components/base/BaseDialog.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import Toast from '../components/shared/Toast.vue';
import RaceBadge from '../components/shared/RaceBadge.vue';
import RankBadge from '../components/shared/RankBadge.vue';
import first from '../assets/krolu.png';
import second from '../assets/krolu1.png';
import third from '../assets/krolu2.png';

const preview = usePreview();
const dialog = ref('');
const notice = ref('');
const listening = ref(false);
const filter = ref('');
const race = ref('Wszystkie');
const players = ref(
  raceSchema.options.map((race, i) => ({
    name: ['Wiking', 'Talos', 'Senna', 'Mroczny', 'Kobold91'][i]!,
    race,
    mmr: 1500,
    deviation: 100,
    selected: i === 0,
    games: [42, 33, 34, 35, 0][i]!,
  })),
);
type Player = (typeof players.value)[number];
const draft = reactive({ name: '', race: 'Ludzie', mmr: 1500, deviation: 100 });
const editing = ref<Player>();
const selected = computed(() => players.value.filter((p) => p.selected).length);
const rows = computed(() =>
  players.value.filter(
    (p) =>
      (race.value === 'Wszystkie' || p.race === race.value) &&
      p.name.toLowerCase().includes(filter.value.toLowerCase()),
  ),
);
const reactions = [
  ['Można grać', first],
  ['Lekka przewaga A', second],
  ['Duża przewaga B', third],
] as const;

function edit(player?: Player) {
  editing.value = player;
  Object.assign(draft, {
    name: player?.name ?? '',
    race: player?.race ?? 'Ludzie',
    mmr: player?.mmr ?? 1500,
    deviation: player?.deviation ?? 100,
  });
  dialog.value = player ? 'Edytuj gracza' : 'Dodaj gracza';
}

function done(message: string) {
  dialog.value = '';
  notice.value = message;
}

function save() {
  const data = {
    name: draft.name.trim(),
    race: raceSchema.parse(draft.race),
    mmr: draft.mmr,
    deviation: draft.deviation,
  };
  if (!data.name) return;
  if (editing.value) Object.assign(editing.value, data);
  else players.value.push({ ...data, games: 0, selected: false });
  filter.value = '';
  race.value = 'Wszystkie';
  done('Zapisano w podglądzie');
}

function reset() {
  players.value.forEach((p) => (p.selected = false));

  done('Wyczyszczono wybór');
}
</script>
<template>
  <header class="hero">
    <div>
      <small
        >PZW+ &nbsp; / &nbsp; {{ preview.streamer ? 'Streamer' : 'Gracz' }} &nbsp; / &nbsp;
        Podgląd</small
      >
      <h1>Komponenty</h1>
      <button class="btn" @click="preview.streamer = !preview.streamer">
        Widok {{ preview.streamer ? 'gracza' : 'streamera' }}
      </button>
      <p>Interfejs ligi 3v3 · Dane przykładowe</p>
    </div>
    <HeroArt />
  </header>
  <section v-if="preview.streamer">
    <h2>Przyciski</h2>
    <div class="flex flex-wrap gap-3">
      <BaseButton :tone="listening ? 'danger' : 'success'" @click="listening = !listening">{{
        listening ? 'Zakończ zapisy' : 'Start zapisów'
      }}</BaseButton>
      <BaseButton tone="primary" :disabled="listening" @click="edit()">Dodaj gracza</BaseButton>
      <BaseButton :disabled="listening" @click="dialog = 'Wygrana A'">Wygrana A</BaseButton>
      <BaseButton :disabled="listening" @click="dialog = 'Wygrana B'">Wygrana B</BaseButton>
      <BaseButton tone="warning" :disabled="listening" @click="dialog = 'Graj mimo przewagi'"
        >Graj mimo przewagi</BaseButton
      >
      <BaseButton tone="danger" :disabled="listening" @click="dialog = 'Reset wyboru'"
        >Reset wyboru</BaseButton
      >
      <BaseButton disabled>Dodaj lobby</BaseButton><BaseButton busy />
    </div>
  </section>
  <div class="grid md:grid-cols-3 gap-4">
    <div v-for="([title, img], i) in reactions" :key="title" class="reaction" :class="'state' + i">
      <div>
        <small>Lobby 0{{ i + 1 }}</small>
        <h3>{{ title }}</h3>
      </div>
      <img :src="img" alt="" width="150" height="112" />
    </div>
  </div>
  <section>
    <div class="flex justify-between">
      <h2>Zgłoszenia</h2>
      <small>{{ listening ? 'Trwają zapisy' : selected + ' z 6' }}</small>
    </div>
    <div class="grid sm:grid-cols-2 gap-4 mb-4">
      <BaseInput v-model="filter" label="Zawodnik" placeholder="Szukaj po nicku" /><BaseSelect
        label="Rasa"
        v-model="race"
        :options="['Wszystkie', ...raceSchema.options]"
      />
    </div>
    <BaseTable
      :headers="['Zawodnik', 'Rasa', 'Ranga', 'Gry', ...(preview.streamer ? ['Akcje'] : [])]"
    >
      <tr v-for="p in rows" :key="players.indexOf(p)">
        <td>
          <BaseCheckbox
            v-if="preview.streamer"
            v-model="p.selected"
            :disabled="listening || (!p.selected && selected >= 6)"
            >{{ p.name }}</BaseCheckbox><template v-else>{{ p.name }}</template>
        </td>
        <td><RaceBadge :race="p.race" /></td>
        <td><RankBadge name="Poziom przykładowy" :abbr="p.games ? 'A' : '—'" /></td>
        <td>{{ p.games }}</td>
        <td v-if="preview.streamer">
          <BaseButton :disabled="listening" @click="edit(p)">Edytuj</BaseButton>
        </td>
      </tr>
      <tr v-if="!rows.length">
        <td colspan="5">Brak wyników</td>
      </tr></BaseTable
    >
  </section>
  <section>
    <h2>Kolory i typografia</h2>
    <div class="flex flex-wrap gap-4">
      <code v-for="c in ['#050507', '#101015', '#21212B', '#BEAAFF', '#82F8B5', '#FF99A8']" :key="c"
        ><span
          class="block h-10 w-24 rounded-md border border-white/10 mb-2"
          :style="{ background: c }"
        ></span
        >{{ c }}</code
      >
    </div>
    <p class="mt-5">
      Inter Regular · <b>Inter Bold</b> · <i class="font-black">Inter Black Italic</i>
    </p>
  </section>
  <BaseDialog v-if="dialog.includes('gracza')" :title="dialog" @close="dialog = ''">
    <form class="grid gap-5" @submit.prevent="save">
      <BaseInput v-model="draft.name" label="Nick w lidze" required pattern=".*\S.*" />
      <BaseSelect v-model="draft.race" label="Rasa" :options="raceSchema.options" />
      <div class="grid grid-cols-2 gap-4">
        <BaseInput type="number" required v-model="draft.mmr" label="MMR" /><BaseInput
          type="number"
          min="80"
          required
          v-model="draft.deviation"
          label="Dewiacja"
        />
      </div>
      <div class="flex justify-between">
        <BaseButton @click="dialog = ''">Anuluj</BaseButton
        ><BaseButton type="submit" tone="primary">Zapisz zmiany</BaseButton>
      </div>
    </form></BaseDialog
  >
  <ConfirmDialog
    v-else-if="dialog"
    :title="dialog"
    action="Potwierdź"
    @close="dialog = ''"
    @confirm="dialog === 'Reset wyboru' ? reset() : done('Potwierdzono w podglądzie')"
    >{{
      dialog === 'Reset wyboru' ? 'Odznaczyć wszystkich graczy?' : 'Potwierdzić akcję w podglądzie?'
    }}</ConfirmDialog
  >
  <Toast v-if="notice" :key="notice" @close="notice = ''">{{ notice }}</Toast>
</template>
