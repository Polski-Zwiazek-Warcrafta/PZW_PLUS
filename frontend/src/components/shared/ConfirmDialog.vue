<script setup lang="ts">
import BaseDialog from '../base/BaseDialog.vue';
import BaseButton from '../base/BaseButton.vue';
withDefaults(
  defineProps<{ title: string; action: string; tone?: 'danger' | 'primary'; busy?: boolean }>(),
  { tone: 'danger' },
);
defineEmits<{ close: []; confirm: [] }>();
</script>
<template>
  <BaseDialog :title="title" @close="$emit('close')"
    ><slot />
    <div class="actions flex flex-wrap justify-between gap-3">
      <BaseButton :disabled="busy" @click="$emit('close')">Anuluj</BaseButton
      ><BaseButton :tone="tone" :busy="busy" @click="$emit('confirm')">{{ action }}</BaseButton>
    </div></BaseDialog
  >
</template>
