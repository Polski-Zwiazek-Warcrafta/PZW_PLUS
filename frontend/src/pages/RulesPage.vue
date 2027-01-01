<script setup lang="ts">
import { onMounted, ref } from 'vue';
import rules from '../../../regulamin.md?raw';
import { seasonName } from '../api/client';
import PageHead from '../components/shared/PageHead.vue';

const season = ref('');
const paragraphs = rules
  .trim()
  .split(/\r?\n\r?\n/)
  .filter((line) => line !== '---');

onMounted(async () => {
  season.value = await seasonName();
});
</script>
<template>
  <PageHead title="Zasady" :season="season" place="Warcraft III　/　3v3" />
  <section>
    <template v-for="line in paragraphs" :key="line"
      ><h2 class="mt-5" v-if="line.startsWith('#')">{{ line.replace(/^#+ /, '') }}</h2>
      <p v-else class="mb-3">{{ line.replace(/[*`]|^> /g, '') }}</p></template
    >
  </section>
</template>
