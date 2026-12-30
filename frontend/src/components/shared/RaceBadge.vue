<script setup lang="ts">
import type { raceSchema } from '@pzw/shared';
defineProps<{ race: (typeof raceSchema.options)[number] }>();
</script>
<template>
  <span class="race" :data-race="race">{{ race }}</span>
</template>
