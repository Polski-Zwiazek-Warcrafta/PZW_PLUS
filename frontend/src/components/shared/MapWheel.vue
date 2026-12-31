<script setup lang="ts">
import { computed, ref, onUnmounted } from 'vue';
import type { LeagueMap } from '@pzw/shared';
import BaseDialog from '../base/BaseDialog.vue';
import BaseButton from '../base/BaseButton.vue';
const props = defineProps<{ maps: LeagueMap[] }>();
const emit = defineEmits<{ close: [] }>();
const colors = ['#7256c9', '#2b655e', '#794955', '#39567e', '#7c5c37', '#536a42', '#865394'];
const step = computed(() => 360 / props.maps.length);
const angle = ref(0);
const winner = ref<LeagueMap>();
const spinning = ref(false);
let timer: ReturnType<typeof setTimeout>;
const sectors = computed(() =>
  props.maps.map((map, i) => {
    const start = step.value * i;
    const radians = ((start + step.value / 2) * Math.PI) / 180;
    const color =
      i > 0 && i === props.maps.length - 1 && i % colors.length === 0
        ? colors[2]
        : colors[i % colors.length]!;
    return {
      map,
      color,
      background:
        color +
        ' ' +
        start +
        'deg ' +
        (start + step.value - Math.min(0.85, step.value / 12)) +
        'deg, #15151d 0 ' +
        (start + step.value) +
        'deg',
      left: 50 + 33 * Math.sin(radians) + '%',
      top: 50 - 33 * Math.cos(radians) + '%',
    };
  }),
);
const fill = computed(() =>
  props.maps.length === 1
    ? colors[0]
    : 'conic-gradient(' + sectors.value.map((s) => s.background).join(',') + ')',
);

function spin() {
  if (spinning.value || !props.maps.length) return;
  const i = Math.floor(Math.random() * props.maps.length);
  const chosen = props.maps[i]!;
  const target = 360 - (i + 0.5) * step.value;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  spinning.value = true;
  winner.value = undefined;
  angle.value += 1800 + ((target - (angle.value % 360) + 360) % 360);

  timer = setTimeout(
    () => {
      winner.value = chosen;
      spinning.value = false;
    },
    reduced ? 0 : 3850,
  );
}

onUnmounted(() => clearTimeout(timer));
</script>
<template>
  <BaseDialog
    class="wheel-dialog"
    :title="winner ? 'Wylosowana mapa' : 'Losowanie mapy'"
    @close="emit('close')"
  >
    <div class="wheel-content">
      <p v-if="!maps.length">Dodaj mapę, aby zakręcić kołem.</p>
      <template v-else>
        <p class="subtitle">Losowanie próbne　/　Wynik nie zostanie zapisany</p>
        <div :class="{ concealed: !!winner }" class="wheel">
          <div class="pointer"></div>
          <div class="disc" :style="{ background: fill, transform: 'rotate(' + angle + 'deg)' }">
            <span
              v-for="({ map, left, top }, i) in sectors"
              :key="map.id"
              :style="{ left, top, transform: 'translate(-50%, -50%) rotate(' + -angle + 'deg)' }"
              :title="map.name"
              >{{ maps.length > 9 ? i + 1 : map.name }}</span
            >
          </div>
          <strong>PZW+</strong>
        </div>
        <ol v-if="maps.length > 9 && !winner" class="legend">
          <li v-for="({ map, color }, i) in sectors" :key="map.id">
            <b :style="{ background: color }">{{ i + 1 }}</b>{{ map.name }}
          </li>
        </ol>
        <div v-if="winner" class="result" aria-live="polite">
          <img v-if="winner.image" :src="winner.image" :alt="winner.name" />
          <h3>{{ winner.name }}</h3>
          <BaseButton @click="spin">Losuj ponownie</BaseButton>
        </div>
        <BaseButton v-if="winner" tone="primary" @click="emit('close')">Gotowe</BaseButton>
        <BaseButton v-else tone="primary" :disabled="spinning" @click="spin">{{
          spinning ? 'Losowanie…' : 'Zakręć kołem'
        }}</BaseButton>
      </template>
    </div>
  </BaseDialog>
</template>
<style scoped>
.wheel-dialog {
  width: min(650px, 94vw);
}
.wheel-dialog :deep(header) {
  height: 86px;
}
.wheel-dialog :deep(header button) {
  width: 34px;
  height: 32px;
  padding: 0;
  color: var(--color-accent);
}
.wheel-dialog :deep(h2) {
  font-size: 24px;
}
.wheel-dialog :deep(.p-6) {
  padding: 25px clamp(16px, 5vw, 57px) 57px;
}
.wheel-content {
  text-align: center;
}
.subtitle {
  font-size: 17px;
  font-weight: 700;
}
.wheel {
  position: relative;
  width: min(420px, 100%, 53vh);
  aspect-ratio: 1;
  margin: 38px auto 0;
  container-type: inline-size;
}
.wheel.concealed {
  position: absolute;
  visibility: hidden;
  pointer-events: none;
}
.pointer {
  position: absolute;
  top: -3%;
  left: 47%;
  width: 6%;
  height: 5%;
  clip-path: polygon(0 0, 100% 0, 50% 100%);
  background: #f4f6fc;
  z-index: 1;
}
.disc,
.wheel strong {
  position: absolute;
  inset: 0;
  border-radius: 50%;
}
.disc,
.disc span {
  transition: transform 3.6s cubic-bezier(0.12, 0.65, 0.16, 1);
}
.disc span {
  position: absolute;
  width: 29%;
  font-weight: 700;
  font-size: 3.55cqw;
  text-overflow: ellipsis;
  white-space: nowrap;
  overflow: hidden;
}
.wheel strong {
  inset: 34.5%;
  display: grid;
  place-items: center;
  background: #15151d;
  font-size: 5.5cqw;
  font-weight: 900;
  font-style: italic;
}
.wheel-content > .primary {
  width: 100%;
  margin-top: clamp(28px, 8vh, 87px);
  height: 46px;
}
.legend {
  margin-top: 24px;
  display: grid;
  gap: 8px;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  text-align: left;
  overflow-wrap: anywhere;
}
.legend b {
  display: inline-block;
  width: 28px;
  text-align: center;
  border-radius: 4px;
  margin-right: 6px;
}
.result {
  margin-top: 30px;
}
.result img {
  width: min(256px, 100%);
  aspect-ratio: 1;
  object-fit: contain;
  margin: auto;
  border-radius: 10px;
}
.result h3 {
  margin: 24px 0;
  font-weight: 900;
  font-size: 30px;
  font-style: italic;
  overflow-wrap: anywhere;
}
.result button {
  color: var(--color-accent);
  width: min(284px, 100%);
  font-size: 14px;
}
@media (prefers-reduced-motion: reduce) {
  .disc,
  .disc span {
    transition: none;
  }
}
@media (max-width: 600px) {
  .subtitle {
    font-size: 14px;
  }
  .wheel-dialog :deep(header) {
    padding: 14px;
    height: 68px;
  }
  .wheel-dialog :deep(h2) {
    font-size: 20px;
  }
}
</style>
