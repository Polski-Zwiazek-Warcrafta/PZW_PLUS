<script setup lang="ts">
import { computed } from 'vue';
import type { PublicSignup } from '@pzw/shared';
import { platforms } from '../../text';

const props = defineProps<{ signups: PublicSignup[] }>();

// Figma fills the left column with sixteen rows first. Longer lists are split evenly.
const columns = computed(() => {
  const size = Math.max(16, Math.ceil(props.signups.length / 2));

  return [0, size].map((offset) => ({
    offset,
    rows: props.signups.slice(offset, offset + size),
  }));
});
</script>
<template>
  <div class="columns">
    <section v-for="column in columns" v-show="column.rows.length" :key="column.offset">
      <table>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Gracz</th>
            <th scope="col">Platforma</th>
            <th scope="col">Gry</th>
            <th scope="col">Win ratio</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(signup, i) in column.rows" :key="signup.id">
            <td>{{ column.offset + i + 1 }}</td>
            <td>
              <b :title="signup.nick">{{ signup.nick }}</b>
            </td>
            <td :class="signup.platform">
              {{ signup.platform === 'manual' ? '—' : platforms[signup.platform] }}
            </td>
            <td :class="{ new: signup.isNew }">{{ signup.isNew ? 'Nowy' : signup.games }}</td>
            <td>{{ signup.winRatio === null ? '—' : signup.winRatio + '%' }}</td>
          </tr>
        </tbody>
      </table>
    </section>
  </div>
</template>
<style scoped>
.columns {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 22px;
  align-items: stretch;
}
section {
  padding: 0;
  overflow: hidden;
  border-radius: 14px;
  min-height: calc(100dvh - 230px);
}
table {
  table-layout: fixed;
}
th {
  height: 63px;
  font-size: 15px;
}
td {
  height: 49px;
  color: #a4acbf;
  font-size: 16px;
}
th,
td {
  padding: 0 8px 0 0;
}
th:first-child,
td:first-child {
  width: 11.2%;
  padding-left: 22px;
}
th:nth-child(2) {
  width: 31%;
}
th:nth-child(3) {
  width: 20.2%;
}
th:nth-child(4) {
  width: 16%;
}
td b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  color: #f4f6fc;
}
.twitch {
  color: var(--color-accent);
}
.youtube {
  color: #ff8186;
}
.new {
  color: #f9cb65;
}
@media (max-width: 1200px) {
  .columns {
    grid-template-columns: minmax(0, 1fr);
  }
  section {
    min-height: 0;
  }
}
@media (max-width: 480px) {
  th,
  td {
    font-size: 13px;
  }
  th:first-child,
  td:first-child {
    padding-left: 12px;
  }
}
</style>
