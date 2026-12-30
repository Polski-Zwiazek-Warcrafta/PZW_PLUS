<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string }>();
const model = defineModel<string | number>();
</script>
<template>
  <label>{{ label }}<input v-model="model" v-bind="$attrs" /></label>
</template>
