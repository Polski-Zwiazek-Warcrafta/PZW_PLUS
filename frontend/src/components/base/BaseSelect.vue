<script setup lang="ts">
defineOptions({ inheritAttrs: false });
defineProps<{ label: string; options: readonly string[]; placeholder?: string }>();
const model = defineModel<string>();
</script>
<template>
  <label
    >{{ label
    }}<select v-model="model" v-bind="$attrs">
      <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
      <option v-for="option in options" :key="option">{{ option }}</option>
    </select></label
  >
</template>
