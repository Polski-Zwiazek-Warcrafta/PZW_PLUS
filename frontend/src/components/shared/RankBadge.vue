<script setup lang="ts">
defineProps<{ name: string; abbr: string; image?: string }>();
</script>
<template>
  <span class="inline-flex items-center gap-2 font-bold" :title="name"
    ><img v-if="image" :src="image" alt="" width="24" />{{ abbr }}</span
  >
</template>
