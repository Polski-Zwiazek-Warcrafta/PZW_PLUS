<script setup lang="ts">
import { computed } from 'vue';
import type { PublicLobbyCard, Side } from '@pzw/shared';
import { pad } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import even from '../../assets/graczreakcja.png';
import light from '../../assets/krolu.png';
import heavy from '../../assets/krolu1.png';
import waiting from '../../assets/krolu2.png';

const props = defineProps<{ lobby: PublicLobbyCard; editable?: boolean; busy?: boolean }>();
defineEmits<{ win: [Side]; edit: []; accept: []; remove: [] }>();

const looks = {
  even: { label: 'Można grać', caption: 'KroLu zatwierdza', image: even },
  light: { label: 'Lekka przewaga', caption: 'Będzie blisko', image: light },
  heavy: { label: 'Duża przewaga', caption: 'Kobold na testach', image: heavy },
};
const look = computed(() =>
  props.lobby.paused
    ? { label: 'Wstrzymano　•　duża przewaga', caption: 'Decyzja KroLu', image: waiting }
    : looks[props.lobby.balance.level],
);
const teams = computed(
  () =>
    [
      ['A', props.lobby.teamA],
      ['B', props.lobby.teamB],
    ] as const,
);
</script>
<template>
  <article class="card" :aria-label="'Lobby ' + pad(lobby.number)">
    <header>
      <div>
        <h2>
          <button
            v-if="editable && !lobby.paused"
            :disabled="busy"
            :title="'Edytuj Lobby ' + pad(lobby.number)"
            @click="$emit('edit')"
          >
            Lobby {{ pad(lobby.number) }}
          </button>
          <template v-else>Lobby {{ pad(lobby.number) }}</template>
        </h2>
      </div>
      <b class="balance" :class="lobby.balance.level">
        {{ look.label }}{{ lobby.balance.side ? ' ' + lobby.balance.side : '' }}
      </b>
    </header>
    <div class="teams">
      <section v-for="[side, players] in teams" :key="side" :class="'team-' + side">
        <h3>Drużyna {{ side }}</h3>
        <ul>
          <li v-for="player in players" :key="player.nick">
            <b :title="player.nick">{{ player.nick }}</b>
            <span class="race-name" :data-race="player.race">{{ player.race }}</span>
            <b class="rank">{{ player.rank }}</b>
          </li>
        </ul>
      </section>
    </div>
    <div class="map">
      <img v-if="lobby.map?.image" class="thumb" :src="lobby.map.image" alt="" />
      <i v-else class="thumb">{{ lobby.map?.name ?? '?' }}</i>
      <div>
        <b :title="lobby.map?.name">{{ lobby.map?.name ?? 'Mapa do wylosowania' }}</b>
        <span>{{ look.caption }}</span>
      </div>
      <img class="mood" :src="look.image" alt="" />
    </div>
    <footer v-if="!editable">
      <b :class="lobby.paused ? 'stopped' : 'running'">{{
        lobby.paused ? 'Czekamy na decyzję prowadzącego' : 'Mecz w toku'
      }}</b>
    </footer>
    <footer v-else-if="lobby.paused">
      <BaseButton class="swap" :disabled="busy" @click="$emit('edit')">Zmień graczy</BaseButton>
      <BaseButton class="accept" tone="primary" :disabled="busy" @click="$emit('accept')"
        >Graj mimo przewagi</BaseButton
      >
      <BaseButton class="drop" tone="danger" :disabled="busy" @click="$emit('remove')"
        >Usuń lobby</BaseButton
      >
    </footer>
    <footer v-else>
      <BaseButton
        v-for="side in ['A', 'B'] as const"
        :key="side"
        :disabled="busy || !lobby.map"
        :title="lobby.map ? undefined : 'Najpierw wylosuj mapę'"
        @click="$emit('win', side)"
        >Wygrana {{ side }}</BaseButton
      >
    </footer>
  </article>
</template>
<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  height: 417px;
  padding: 8px 19px 17px;
  border-radius: 14px;
  background: var(--color-panel);
}
.card > header {
  display: flex;
  gap: 16px;
  height: 44px;
  line-height: normal;
}
.card > header > div {
  flex: 0 0 117px;
}
h2 {
  margin: 0;
  font-size: 16px;
  font-style: italic;
  text-transform: uppercase;
}
h2 button {
  font: inherit;
  text-transform: inherit;
}
h2 button:hover:enabled {
  color: var(--color-accent);
}
header span {
  color: #a4acbf;
  font-size: 12px;
  font-weight: 700;
}
.balance {
  flex: 1;
  height: 38px;
  margin-top: 4px;
  overflow: hidden;
  border-radius: 8px;
  font-size: 15px;
  line-height: 38px;
  text-align: center;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.even {
  background: #102d27;
  color: #63dab2;
}
.light {
  background: #302719;
  color: #f9cb65;
}
.heavy {
  background: #361d26;
  color: #ff8186;
}
.teams {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 11px;
}
.teams section {
  height: 142px;
  padding: 11px 13px;
  border-radius: 9px;
  background: #251820;
}
.teams .team-B {
  background: #121c2d;
}
.teams h3 {
  margin: 0 0 6px;
  color: #ff8186;
  font-size: 15px;
  line-height: 18px;
}
.teams .team-B h3 {
  color: #8ec8ff;
}
.teams li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 76px 32px;
  gap: 6px;
  align-items: center;
  height: 32px;
  font-size: 13px;
}
.teams li b:first-child {
  overflow: hidden;
  font-size: 15px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.race-name {
  white-space: nowrap;
}
.rank {
  color: var(--color-accent);
}
.map {
  display: flex;
  align-items: center;
  gap: 15px;
  height: 120px;
  padding: 6px 0 6px 6px;
  overflow: hidden;
  border-radius: 10px;
  background: #09090e;
}
.map > div {
  flex: 1;
  min-width: 0;
}
.thumb {
  display: grid;
  flex: none;
  place-items: center;
  width: 108px;
  height: 108px;
  overflow: hidden;
  border-radius: 11px;
  object-fit: cover;
  background: #241f34;
  color: var(--color-accent);
  font-size: 15px;
  font-weight: 900;
  line-height: 1.2;
  text-align: center;
}
.map b {
  display: block;
  overflow: hidden;
  font-size: 18px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.map span {
  color: #a4acbf;
  font-size: 14px;
}
.mood {
  flex: none;
  align-self: flex-end;
  width: 150px;
  height: 112px;
  margin-bottom: -6px;
  object-fit: contain;
  object-position: bottom;
  mix-blend-mode: screen;
}
.card > footer {
  display: flex;
  gap: 11px;
  height: 46px;
  margin: 0;
  padding: 0;
}
footer button {
  flex: 1 1 246px;
  width: auto;
  height: 46px;
  min-width: 0;
  padding: 0 8px;
  font-size: 15px;
}
footer .swap {
  flex-basis: 151px;
}
footer .accept {
  flex-basis: 194px;
}
footer .drop {
  flex-basis: 148px;
}
footer > b {
  font-size: 16px;
  line-height: 46px;
}
.running {
  color: #63dab2;
}
.stopped {
  color: #ff8186;
}
@media (max-width: 680px) {
  .card {
    height: auto;
    padding: 12px;
  }
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
  .mood {
    width: 96px;
  }
  .thumb {
    width: 84px;
    height: 84px;
  }
  .card > footer {
    flex-wrap: wrap;
    height: auto;
  }
  footer button {
    flex-basis: 120px;
  }
}
</style>
