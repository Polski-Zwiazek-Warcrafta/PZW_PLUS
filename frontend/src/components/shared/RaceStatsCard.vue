<script setup lang="ts">
import { computed } from 'vue';
import type { RaceStats } from '@pzw/shared';
import { decimal } from '../../text';

const props = defineProps<{ title: string; rows: RaceStats[] }>();
const order = ['Nocne elfy', 'Orki', 'Ludzie', 'Nieumarli', 'Random'];
const total = computed(() => props.rows.reduce((sum, row) => sum + row.players, 0));
const sorted = computed(() =>
  [...props.rows].sort((a, b) => order.indexOf(a.race) - order.indexOf(b.race)),
);

function share(players: number) {
  return total.value ? decimal((100 * players) / total.value, 1) + '%' : '—';
}
</script>
<template>
  <section>
    <table>
      <caption class="sr-only">
        {{
          title
        }}
      </caption>
      <thead>
        <tr>
          <th scope="col" colspan="2">
            <h2>{{ title }}</h2>
          </th>
          <th scope="col">Udział</th>
          <th scope="col">Win ratio</th>
        </tr>
      </thead>
      <tbody>
        <tr class="bar" aria-hidden="true">
          <td colspan="4">
            <div>
              <template v-for="row in sorted" :key="row.race"
                ><i
                  v-if="row.players"
                  class="race-name"
                  :data-race="row.race"
                  :style="{ flexGrow: row.players }"
                ></i
              ></template>
            </div>
          </td>
        </tr>
        <tr v-for="row in sorted" :key="row.race">
          <th scope="row" class="race-name" :data-race="row.race">{{ row.race }}</th>
          <td>{{ row.players }} os.</td>
          <td>{{ share(row.players) }}</td>
          <td>
            <b>{{ row.winRatio === null ? '—' : row.winRatio + '%' }}</b>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
<style scoped>
h2 {
  margin: 0;
  color: #f4f6fc;
}
th,
td {
  padding: 13px 8px 13px 0;
  border: 0;
  width: 20%;
}
tbody th {
  width: 40%;
}
tbody th {
  font-size: 17px;
}
.bar td {
  padding: 8px 0 14px;
}
.bar div {
  display: flex;
  gap: 4px;
  height: 14px;
  border-radius: 4px;
  overflow: hidden;
  background: #21212b;
}
.bar i {
  flex-basis: 0;
  border-radius: 4px;
}
.bar .race-name {
  background: currentColor;
}
</style>
