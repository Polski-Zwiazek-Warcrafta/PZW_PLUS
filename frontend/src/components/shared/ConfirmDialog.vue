<script setup lang="ts">
import BaseDialog from '../base/BaseDialog.vue';
import BaseButton from '../base/BaseButton.vue';
defineProps<{ title: string; action: string }>();
defineEmits<{ close: []; confirm: [] }>();
</script>
<template>
  <BaseDialog :title="title" @close="$emit('close')"
    ><slot />
    <div class="flex flex-wrap justify-between gap-3">
      <BaseButton @click="$emit('close')">Anuluj</BaseButton
      ><BaseButton tone="danger" @click="$emit('confirm')">{{ action }}</BaseButton>
    </div></BaseDialog
  >
</template>
