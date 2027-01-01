<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { profileSchema, type Profile } from '@pzw/shared';
import { get } from '../../api/client';
import { useLive } from '../../live';
import { decimal, plural, signed } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseTable from '../base/BaseTable.vue';
import elves from '../../assets/drzewiec.png';
import humans from '../../assets/wieza.png';
import orcs from '../../assets/peon.png';
import undead from '../../assets/ogien.png';
import random from '../../assets/graczreakcja.png';

const props = defineProps<{ id: string; nick: string }>();
defineEmits<{ close: [] }>();
const units = {
  'Nocne elfy': elves,
  Ludzie: humans,
  Orki: orcs,
  Nieumarli: undead,
  Random: random,
};
const profile = ref<Profile>();
const failed = ref(false);
const player = computed(() => profile.value?.player);
const games = computed(() => (player.value ? player.value.wins + player.value.losses : 0));
const share = computed(() => (games.value ? (100 * player.value!.wins) / games.value : 0));

async function load() {
  failed.value = false;
  try {
    profile.value = await get('ranking/players/' + props.id, profileSchema);
  } catch {
    failed.value = !profile.value;
  }
}

onMounted(load);

useLive(load);
</script>
<template>
  <BaseDialog class="panel-dialog profile-dialog" :title="nick" @close="$emit('close')">
    <div v-if="failed">
      <p role="alert">Nie udało się pobrać profilu.</p>
      <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
    </div>
    <p v-else-if="!profile || !player" role="status">Ładowanie profilu…</p>
    <template v-else>
      <div class="top">
        <div>
          <small>{{ player.rank }}　/　{{ player.race }}　/　{{ profile.season }}</small>
          <dl>
            <div>
              <dt>Miejsce</dt>
              <dd>{{ player.place }}</dd>
            </div>
            <div>
              <dt>Punkty</dt>
              <dd>{{ player.points }}</dd>
            </div>
            <div>
              <dt>Gry</dt>
              <dd>{{ games }}</dd>
            </div>
          </dl>
        </div>
        <img :src="units[player.race]" alt="" />
      </div>
      <div v-if="games" class="bar"><i :style="{ width: share + '%' }"></i></div>
      <p class="score">
        <b
          >{{ plural(player.wins, 'wygrana', 'wygrane', 'wygranych') }}　/　{{
            plural(player.losses, 'porażka', 'porażki', 'porażek')
          }}</b
        >
        <span v-if="games">{{ decimal(share, 1) }}% wygranych</span>
      </p>
      <h3>Ostatnie mecze</h3>
      <p v-if="!profile.matches.length">Brak rozegranych meczów.</p>
      <BaseTable v-else :headers="['Mecz', 'Mapa', 'Wynik', 'Punkty']">
        <tr v-for="match in profile.matches" :key="match.number">
          <td>
            <RouterLink
              class="match"
              :to="{ name: 'Mecze', query: { mecz: match.number } }"
              :aria-label="'Otwórz mecz #' + match.number"
              >#{{ match.number }}</RouterLink
            >
          </td>
          <td>{{ match.map }}</td>
          <td :class="match.won ? 'won' : 'lost'">{{ match.won ? 'Wygrana' : 'Porażka' }}</td>
          <td>{{ signed(match.points) }}</td>
        </tr>
      </BaseTable>
    </template>
  </BaseDialog>
</template>
<style scoped>
.profile-dialog {
  width: min(754px, 94vw);
}
.top {
  display: flex;
  justify-content: space-between;
  gap: 20px;
}
.top img {
  width: 170px;
  height: 170px;
  object-fit: contain;
  mix-blend-mode: screen;
}
dl {
  display: flex;
  gap: 44px;
  margin-top: 36px;
}
dt {
  color: #a4acbf;
  font-size: 15px;
}
dd {
  font-size: 32px;
  font-weight: 700;
}
.bar {
  height: 12px;
  overflow: hidden;
  border-radius: 6px;
  background: #ff8186;
}
.bar i {
  display: block;
  height: 100%;
  background: #63dab2;
}
.score {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8px;
}
tbody tr {
  position: relative;
}
tbody tr:hover {
  background: #beaaff14;
}
/* The link covers its whole row, so a click anywhere opens the match. */
.match::after {
  content: '';
  position: absolute;
  inset: 0;
}
h3 {
  margin: 12px 0 0;
}
.won {
  color: #63dab2;
}
.lost {
  color: #ff8186;
}
@media (max-width: 600px) {
  .top img {
    width: 90px;
    height: 110px;
  }
  dl {
    gap: 20px;
  }
}
</style>
