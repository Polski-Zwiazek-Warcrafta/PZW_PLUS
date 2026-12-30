<script setup lang="ts">
defineProps<{ disabled?: boolean }>();
const checked = defineModel<boolean>();
</script>
<template>
  <label class="flex items-center gap-3"
    ><input :disabled="disabled" type="checkbox" v-model="checked" /><slot
  /></label>
</template>
