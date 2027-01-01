<script setup lang="ts">
import { ref, watch } from 'vue';
import type { Video } from '@pzw/shared';

const props = defineProps<{ video: Video }>();
const playing = ref(false);
const cover = ref('');

watch(
  () => props.video.id,
  (id) => {
    playing.value = false;
    cover.value = `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
  },
  { immediate: true },
);

// Without a large cover YouTube answers with a grey picture 120 pixels wide.
function checkCover(event: Event) {
  if ((event.target as HTMLImageElement).naturalWidth === 120) smallerCover();
}

function smallerCover() {
  cover.value = `https://i.ytimg.com/vi/${props.video.id}/hqdefault.jpg`;
}
</script>
<template>
  <section class="video">
    <div class="screen">
      <iframe
        v-if="playing"
        :src="`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`"
        :title="video.title"
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        referrerpolicy="strict-origin-when-cross-origin"
        allowfullscreen
      ></iframe>
      <button v-else :aria-label="'Odtwórz film: ' + video.title" @click="playing = true">
        <img :src="cover" alt="" @load="checkCover" @error.once="smallerCover" />
        <svg viewBox="0 0 76 52" aria-hidden="true">
          <rect width="76" height="52" rx="12" fill="#ec2f43" />
          <path d="M29 15v22l20-11z" fill="#fff" />
        </svg>
      </button>
    </div>
    <div class="about">
      <small>YouTube　/　KroLu</small>
      <p class="label">Najnowszy film</p>
      <h2>
        <a
          :href="'https://www.youtube.com/watch?v=' + video.id"
          target="_blank"
          rel="noopener noreferrer"
          >{{ video.title }}</a
        >
      </h2>
      <p class="date">
        {{ new Date(video.date).toLocaleDateString('pl-PL', { dateStyle: 'long' }) }}
      </p>
      <slot />
    </div>
  </section>
</template>
<style scoped>
.video {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
  align-items: center;
  gap: clamp(20px, 5vw, 100px);
  padding: 22px;
}
.screen {
  aspect-ratio: 16/9;
  border-radius: 12px;
  overflow: hidden;
  background: #000;
}
iframe,
button,
img {
  display: block;
  width: 100%;
  height: 100%;
}
button {
  position: relative;
}
img {
  object-fit: cover;
}
svg {
  position: absolute;
  inset: 0;
  margin: auto;
  width: 76px;
}
button:hover svg {
  filter: brightness(1.16);
}
small {
  color: #ff8186;
  text-transform: none;
  font-size: 16px;
}
h2 {
  margin: 8px 0 12px;
  font-size: clamp(26px, 2.4vw, 44px);
  line-height: 1.2;
  overflow-wrap: anywhere;
}
h2 a:hover {
  color: var(--color-accent);
  text-decoration: underline;
}
.label {
  margin-top: 14px;
  font-size: clamp(16px, 1.1vw, 20px);
  font-weight: 700;
}
.about :slotted(.social) {
  margin-top: 28px;
}
@media (max-width: 800px) {
  .video {
    grid-template-columns: minmax(0, 1fr);
    padding: 14px;
  }
}
</style>
