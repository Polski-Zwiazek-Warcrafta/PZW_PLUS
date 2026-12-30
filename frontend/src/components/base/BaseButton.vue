<script setup lang="ts">
defineProps<{
  tone?: 'primary' | 'danger' | 'success' | 'secondary' | 'warning';
  busy?: boolean;
}>();
</script>
<template>
  <button type="button" class="btn" :class="tone" :aria-busy="busy" :disabled="busy">
    <slot v-if="!busy" /><template v-else>Zapisywanie…</template>
  </button>
</template>
