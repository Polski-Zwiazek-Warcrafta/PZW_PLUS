<script setup lang="ts">
const props = defineProps<{
  headers: string[];
  /** Headings that work as sorting buttons. */
  sortable?: string[];
  sorted?: { name: string; descending: boolean } | undefined;
}>();
defineEmits<{ sort: [name: string] }>();

function direction(name: string) {
  if (props.sorted?.name !== name) return undefined;
  return props.sorted.descending ? 'descending' : 'ascending';
}
</script>
<template>
  <div class="overflow-x-auto" role="region" :aria-label="headers.join(', ')" tabindex="0">
    <table>
      <thead>
        <tr>
          <th v-for="name in headers" :key="name" scope="col" :aria-sort="direction(name)">
            <button
              v-if="sortable?.includes(name)"
              type="button"
              class="sort"
              @click="$emit('sort', name)"
            >
              {{ name
              }}<i aria-hidden="true">{{
                { ascending: '▲', descending: '▼', none: '↕' }[direction(name) ?? 'none']
              }}</i>
            </button>
            <template v-else>{{ name }}</template>
          </th>
        </tr>
      </thead>
      <tbody>
        <slot />
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.sort {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0;
  background: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.sort:hover,
[aria-sort] .sort {
  color: #fff;
}
.sort i {
  width: 12px;
  font-size: 10px;
  font-style: normal;
}
</style>
