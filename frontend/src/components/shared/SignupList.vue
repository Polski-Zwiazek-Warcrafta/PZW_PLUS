<script setup lang="ts">
import type { AdminSignup } from '@pzw/shared';
import { platforms, plural } from '../../text';
import BaseButton from '../base/BaseButton.vue';

defineProps<{ signups: AdminSignup[]; editable?: boolean; busy?: boolean }>();
defineEmits<{ add: []; edit: [AdminSignup]; remove: [AdminSignup] }>();
</script>
<template>
  <section class="signups" :class="{ editable, empty: !signups.length }">
    <header>
      <h2>Zgłoszenia</h2>
      <b v-if="signups.length">{{ plural(signups.length, 'osoba', 'osoby', 'osób') }}</b>
    </header>
    <div v-if="!signups.length" class="blank">
      <h3>Lista zgłoszeń jest pusta</h3>
      <BaseButton v-if="editable" :disabled="busy" @click="$emit('add')">Dodaj ręcznie</BaseButton>
      <img src="../../assets/peon.png" alt="" />
    </div>
    <template v-else>
      <button v-if="editable" class="soft add" :disabled="busy" @click="$emit('add')">
        + Dodaj ręcznie
      </button>
      <p v-else class="caption">Lista graczy</p>
      <ul>
        <li v-for="signup in signups" :key="signup.id" :class="{ taken: signup.lobby }">
          <div class="who">
            <b :title="signup.nick">{{ signup.nick }}</b><span
              v-if="signup.platform !== 'manual'"
              >{{ platforms[signup.platform] }}</span
            >
          </div>
          <b v-if="signup.isNew" class="new">Nowy</b>
          <template v-else>
            <span class="games">{{ plural(signup.games, 'gra', 'gry', 'gier') }}</span>
            <b class="ratio">{{ signup.winRatio === null ? '—' : signup.winRatio + '%' }}</b>
          </template>
          <b v-if="signup.lobby" class="busy">Lobby {{ signup.lobby }}</b>
          <div v-else-if="editable" class="tools">
            <button
              v-if="signup.isNew"
              class="soft create"
              :disabled="busy"
              :aria-label="'Dodaj gracza ' + signup.nick"
              @click="$emit('edit', signup)"
            >
              Dodaj
            </button>
            <button
              v-else
              class="soft edit"
              :disabled="busy"
              :aria-label="'Edytuj gracza ' + signup.nick"
              @click="$emit('edit', signup)"
            >
              Edytuj
            </button>
            <button
              class="soft remove"
              :disabled="busy"
              :aria-label="'Usuń zgłoszenie ' + signup.nick"
              @click="$emit('remove', signup)"
            >
              ×
            </button>
          </div>
          <b v-else-if="!signup.isNew" class="free">Wolny</b>
        </li>
      </ul>
    </template>
  </section>
</template>
<style scoped>
.signups {
  padding: 0;
  overflow: auto;
  scrollbar-color: #343442 transparent;
  scrollbar-width: thin;
  border-radius: 14px;
}
.signups header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 35px 0 21px;
}
.empty header {
  padding: 24px 28px 0;
}
.signups h2 {
  margin: 0;
  font-size: 24px;
  line-height: 29px;
}
.signups header b {
  color: var(--color-accent);
  font-size: 15px;
}
.blank {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 234px 16px 40px;
  text-align: center;
}
.blank h3 {
  margin: 0;
  font-size: 22px;
  line-height: 27px;
}
.blank button {
  width: min(264px, 100%);
  height: 46px;
  margin-top: 36px;
  padding: 0;
}
.blank img {
  width: 133px;
  height: 141px;
  margin-top: 42px;
  object-fit: contain;
  mix-blend-mode: screen;
}
.soft {
  height: 32px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
.soft:hover:enabled {
  filter: brightness(1.25);
}
.add {
  display: block;
  width: calc(100% - 34px);
  margin: 27px 17px 20px;
}
.caption {
  height: 32px;
  margin: 27px 21px 20px;
  font-size: 15px;
  font-weight: 700;
  line-height: 32px;
}
li {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 50px 40px 82px;
  align-items: center;
  gap: 8px;
  height: 53px;
  padding: 0 22px 0 21px;
  border-top: 1px solid #27272f;
  font-size: 14px;
}
.editable li {
  grid-template-columns: minmax(0, 1fr) 50px 34px 101px;
  padding-left: 51px;
}
.who b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  line-height: 19px;
}
.who span {
  display: block;
  margin-top: 1px;
  color: #a4acbf;
  font-size: 13px;
  line-height: 16px;
}
.games {
  color: #a4acbf;
  text-align: right;
  white-space: nowrap;
}
.ratio {
  text-align: right;
}
.new {
  grid-column: span 2;
  color: #f9cb65;
  font-size: 15px;
  text-align: center;
}
.tools {
  display: flex;
  justify-content: flex-end;
  gap: 7px;
}
.edit,
.create {
  width: 62px;
}
.remove {
  width: 32px;
  color: #ff8186;
  font-size: 18px;
}
.taken .who b,
.busy {
  color: #a4acbf;
}
.busy {
  font-size: 15px;
  text-align: right;
}
.free {
  color: #63dab2;
  text-align: right;
}
@media (max-width: 1700px) {
  .editable li {
    padding: 0 14px 0 21px;
  }
}
@media (max-width: 1200px) {
  .blank {
    padding-top: 60px;
  }
}
@media (max-width: 480px) {
  .editable li {
    padding: 0 12px 0 16px;
  }
}
</style>
