<script setup lang="ts">
import { onMounted, ref } from 'vue';
defineProps<{ title: string }>();
defineEmits<{ close: [] }>();
const dialog = ref<HTMLDialogElement>();

onMounted(() => dialog.value?.showModal());
</script>
<template>
  <dialog ref="dialog" :aria-label="title" @cancel.prevent="$emit('close')">
    <header class="flex justify-between items-center">
      <h2>{{ title }}</h2>
      <button aria-label="Zamknij" class="btn" @click="$emit('close')">×</button>
    </header>
    <div class="p-6 grid gap-5"><slot /></div>
  </dialog>
</template>
