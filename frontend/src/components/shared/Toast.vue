<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue';
const emit = defineEmits<{ close: [] }>();
let timer: ReturnType<typeof setTimeout>;

onMounted(() => {
  timer = setTimeout(() => emit('close'), 3200);
});

onUnmounted(() => clearTimeout(timer));
</script>
<template>
  <div
    role="status"
    class="fixed z-50 bottom-5 right-5 rounded-xl bg-[#102d27] p-5 text-[#82f8b5] shadow-xl"
  >
    <slot /><button aria-label="Zamknij" class="ml-4" @click="$emit('close')">×</button>
  </div>
</template>
