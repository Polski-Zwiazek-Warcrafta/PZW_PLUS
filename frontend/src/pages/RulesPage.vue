<script setup lang="ts">
import { useRoute } from 'vue-router';
import rules from '../../../regulamin.md?raw';
const route = useRoute();
const paragraphs = rules
  .trim()
  .split(/\r?\n\r?\n/)
  .filter((line) => line !== '---');
</script>
<template>
  <header>
    <small
      >Sezon 01 / {{ route.meta.admin ? 'Panel streamera' : 'Warcraft III / 3v3' }} · Podgląd</small
    >
    <h1>{{ route.name }}</h1>
  </header>
  <section>
    <template v-for="line in paragraphs" :key="line"
      ><h2 class="mt-5" v-if="line.startsWith('#')">{{ line.replace(/^#+ /, '') }}</h2>
      <p v-else class="mb-3">{{ line.replace(/[*`]|^> /g, '') }}</p></template
    >
  </section>
</template>
