<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue';
import type { RoundMap, WheelMap } from '@pzw/shared';
import { createWheelSound, tickTimes } from '../../sound';
import BaseDialog from '../base/BaseDialog.vue';
import BaseButton from '../base/BaseButton.vue';
// The server draws the map and uses it up in the cycle. The wheel only shows its decision.
const props = defineProps<{
  maps: WheelMap[] | null;
  failed?: boolean;
  error?: string;
  draw: () => Promise<RoundMap | null>;
  refill: () => Promise<boolean>;
}>();
const emit = defineEmits<{ close: []; retry: []; settled: [] }>();
const colors = ['#7256c9', '#2b655e', '#794955', '#39567e', '#7c5c37', '#536a42', '#865394'];
// The sectors stay in place during a spin, even when the parent already has the next pool.
const shown = ref<WheelMap[]>(props.maps ?? []);
const step = computed(() => 360 / shown.value.length);
const angle = ref(0);
const winner = ref<RoundMap>();
const spinning = ref(false);
const refilling = ref(false);
const refilled = ref(false);
const storageKey = 'pzw-wheel-muted';
const muted = ref(localStorage.getItem(storageKey) === '1');
let sound: ReturnType<typeof createWheelSound> | undefined;
let timer: ReturnType<typeof setTimeout>;
let closed = false;
const sectors = computed(() =>
  shown.value.map((map, i) => {
    const start = step.value * i;
    const radians = ((start + step.value / 2) * Math.PI) / 180;
    const color =
      i > 0 && i === shown.value.length - 1 && i % colors.length === 0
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
  shown.value.length === 1
    ? colors[0]
    : 'conic-gradient(' + sectors.value.map((s) => s.background).join(',') + ')',
);

watch(
  () => props.maps,
  (maps) => {
    if (maps && !spinning.value) shown.value = maps;
  },
);

function toggleSound() {
  muted.value = !muted.value;
  localStorage.setItem(storageKey, muted.value ? '1' : '0');
  sound?.mute(muted.value);
}

async function spin() {
  if (spinning.value || refilling.value || !props.maps?.length) return;
  refilled.value = false;
  shown.value = props.maps;
  spinning.value = true;
  // Browsers allow sound only after a click, so it starts here and not when the page opens.
  sound ??= createWheelSound(muted.value);
  const chosen = await props.draw();
  if (closed) return;
  if (!chosen) {
    spinning.value = false;
    return;
  }
  winner.value = undefined;
  const i = shown.value.findIndex((map) => map.id === chosen.id);
  const target = 360 - (Math.max(0, i) + 0.5) * step.value;
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  // A library changed in another tab may lack the drawn map, then only its name is shown.
  const from = angle.value;
  if (i >= 0) angle.value += 1800 + ((target - (angle.value % 360) + 360) % 360);

  if (i >= 0 && !reduced) sound.spin(tickTimes(from, angle.value, step.value));

  timer = setTimeout(
    () => {
      winner.value = chosen;
      spinning.value = false;
      sound?.win();
      emit('settled');
    },
    reduced || i < 0 ? 0 : 3850,
  );
}

async function refill() {
  if (spinning.value || refilling.value) return;
  refilling.value = true;
  refilled.value = await props.refill();
  refilling.value = false;
  if (refilled.value) winner.value = undefined;
}

onUnmounted(() => {
  closed = true;
  clearTimeout(timer);
  sound?.close();
});
</script>
<template>
  <BaseDialog
    class="wheel-dialog"
    :title="winner ? 'Wylosowana mapa' : 'Losowanie mapy'"
    @close="emit('close')"
  >
    <div class="wheel-content">
      <template v-if="failed && !winner">
        <p role="alert">Nie udało się pobrać map.</p>
        <BaseButton class="mt-4" @click="emit('retry')">Spróbuj ponownie</BaseButton>
      </template>
      <p v-else-if="!maps" role="status">Ładowanie map…</p>
      <p v-else-if="!maps.length">
        Dodaj pierwszą mapę w zakładce <RouterLink to="/mapy">Mapy</RouterLink>.
      </p>
      <template v-else>
        <p class="subtitle">Poprzednie lobby zachowają swoje mapy</p>
        <button type="button" class="sound" :aria-pressed="!muted" @click="toggleSound">
          Dźwięk: {{ muted ? 'wył.' : 'wł.' }}
        </button>
        <div :class="{ concealed: !!winner }" class="wheel">
          <div class="pointer"></div>
          <div class="disc" :style="{ background: fill, transform: 'rotate(' + angle + 'deg)' }">
            <span
              v-for="({ map, left, top }, i) in sectors"
              :key="map.id"
              :style="{ left, top, transform: 'translate(-50%, -50%) rotate(' + -angle + 'deg)' }"
              :title="map.name"
              >{{ shown.length > 9 ? i + 1 : map.name }}</span
            >
          </div>
          <strong>PZW+</strong>
        </div>
        <ol v-if="shown.length > 9 && !winner" class="legend">
          <li v-for="({ map, color }, i) in sectors" :key="map.id">
            <b :style="{ background: color }">{{ i + 1 }}</b>{{ map.name }}
          </li>
        </ol>
        <div v-if="winner" class="result" aria-live="polite">
          <img v-if="winner.image" :src="winner.image" :alt="winner.name" />
          <h3>{{ winner.name }}</h3>
          <BaseButton :disabled="spinning || refilling" @click="spin">Losuj ponownie</BaseButton>
        </div>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <BaseButton v-if="winner" tone="primary" @click="emit('close')">Gotowe</BaseButton>
        <BaseButton v-else tone="primary" :disabled="spinning || refilling" @click="spin">{{
          spinning ? 'Losowanie…' : 'Zakręć kołem'
        }}</BaseButton>
        <BaseButton class="refill" :disabled="spinning || refilling" @click="refill"
          >Przywróć wszystkie mapy</BaseButton
        >
        <p v-if="refilled" class="refilled" role="status">
          Koło jest pełne. Mapy w kole: {{ maps.length }}
        </p>
      </template>
    </div>
  </BaseDialog>
</template>
<style scoped>
.error {
  margin-top: 16px;
  color: #ff9595;
}
.wheel-content a {
  color: var(--color-accent);
  font-weight: 700;
}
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
  position: relative;
  overflow: hidden;
  text-align: center;
}
.subtitle {
  font-size: 17px;
  font-weight: 700;
}
.sound {
  margin-top: 10px;
  padding: 4px 12px;
  border-radius: 7px;
  background: var(--color-control);
  color: var(--color-accent);
  font-size: 13px;
  font-weight: 700;
}
.wheel {
  position: relative;
  width: min(420px, 100%, 53vh);
  aspect-ratio: 1;
  margin: 26px auto 0;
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
.wheel-content > .refill {
  width: 100%;
  margin-top: 12px;
  height: 46px;
}
.refilled {
  margin-top: 12px;
  color: #62e4af;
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
@media (max-height: 900px) {
  .wheel {
    width: min(420px, 100%, 43vh);
    margin-top: 18px;
  }
  .wheel-content > .primary {
    margin-top: 28px;
  }
  .wheel-dialog :deep(.p-6) {
    padding-bottom: 28px;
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
