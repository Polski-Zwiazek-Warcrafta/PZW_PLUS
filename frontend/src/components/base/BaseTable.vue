<script setup lang="ts">
defineProps<{ headers: string[] }>();
</script>
<template>
  <div class="overflow-x-auto" role="region" :aria-label="headers.join(', ')" tabindex="0">
    <table>
      <thead>
        <tr>
          <th v-for="name in headers" :key="name" scope="col">{{ name }}</th>
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>
