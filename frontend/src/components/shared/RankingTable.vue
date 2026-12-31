<script setup lang="ts">
import type { AdminStanding, Standing } from '@pzw/shared';
import { decimal, rankColor } from '../../text';
import RaceBadge from './RaceBadge.vue';

type Row = Standing | AdminStanding;
defineProps<{
  rows: Row[];
  ranks?: string[];
  finalists?: number;
  /** Shows ratings and the edit button instead of the form and the kind of the place. */
  admin?: boolean;
  /** Archived seasons keep no recent matches. */
  archive?: boolean;
}>();
defineEmits<{ profile: [id: string]; edit: [row: AdminStanding] }>();

function ratio({ wins, losses }: Row) {
  return wins + losses ? decimal((100 * wins) / (wins + losses), 1) + '%' : '—';
}
</script>
<template>
  <div class="ranking" role="region" aria-label="Ranking" tabindex="0">
    <table>
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col">Gracz</th>
          <th scope="col">Rasa</th>
          <th scope="col">Ranga</th>
          <th scope="col">PKT</th>
          <th scope="col">Gry</th>
          <th scope="col">W</th>
          <th scope="col">L</th>
          <th scope="col">Win ratio</th>
          <template v-if="admin">
            <th scope="col">MMR</th>
            <th scope="col">Dewiacja</th>
            <th scope="col">Profil</th>
          </template>
          <template v-else>
            <th v-if="!archive" scope="col">Forma</th>
            <th scope="col">Klasyfikacja</th>
          </template>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="row in rows"
          :key="row.place"
          :class="{
            rated: row.kind === 'MMR',
            finalist: row.kind !== 'MMR' && row.place <= (finalists ?? 0),
            last: row.place === finalists,
          }"
        >
          <td>{{ row.place }}</td>
          <td class="nick">
            <button v-if="row.id" :title="'Profil: ' + row.nick" @click="$emit('profile', row.id)">
              {{ row.nick }}
            </button>
            <b v-else>{{ row.nick }}</b>
          </td>
          <td><RaceBadge :race="row.race" /></td>
          <td>
            <b
              :style="
                ranks?.includes(row.rank)
                  ? { color: rankColor(ranks.indexOf(row.rank), ranks.length) }
                  : undefined
              "
              >{{ row.rank }}</b
            >
          </td>
          <td>
            <b>{{ row.points }}</b>
          </td>
          <td>{{ row.wins + row.losses }}</td>
          <td class="won">{{ row.wins }}</td>
          <td class="lost">{{ row.losses }}</td>
          <td>{{ ratio(row) }}</td>
          <template v-if="admin && 'mmr' in row">
            <td>{{ row.mmr === null ? '—' : decimal(row.mmr) }}</td>
            <td>{{ row.deviation === null ? '—' : decimal(row.deviation) }}</td>
            <td>
              <button
                v-if="row.id"
                class="edit"
                :aria-label="'Edytuj gracza ' + row.nick"
                @click="$emit('edit', row)"
              >
                Edytuj
              </button>
            </td>
          </template>
          <template v-else>
            <td v-if="!archive">
              <span
                class="form"
                role="img"
                :aria-label="
                  row.form.map((won) => (won ? 'wygrana' : 'porażka')).join(', ') || 'brak gier'
                "
              >
                <i v-for="(won, i) in row.form" :key="i" :class="won ? 'win' : 'loss'"></i>
              </span>
            </td>
            <td class="kind">{{ row.kind }}</td>
          </template>
        </tr>
        <tr v-if="!rows.length">
          <td colspan="12">Brak wyników</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
<style scoped>
.ranking {
  overflow-x: auto;
  border-radius: 12px;
  background: #09090c;
}
th {
  height: 48px;
  padding: 0 14px;
  border: 0;
  background: #141419;
}
td {
  height: 45px;
  padding: 0 14px;
  border-color: #17171d;
}
td:first-child {
  border-left: 4px solid #343442;
  color: #a4acbf;
  font-weight: 700;
}
.finalist td:first-child {
  border-left-color: #7256c9;
  color: var(--color-accent);
}
.rated td:first-child {
  border-left-color: #f9cb65;
}
.rated td:first-child,
.rated .kind {
  color: #f9cb65;
}
.last td {
  border-bottom: 2px solid #7256c9;
}
.nick button,
.nick b {
  font-weight: 700;
}
.nick button:hover {
  color: var(--color-accent);
  text-decoration: underline;
}
.won {
  color: #63dab2;
}
.lost {
  color: #ff8186;
}
.form {
  display: inline-flex;
  gap: 4px;
}
.form i {
  width: 10px;
  height: 18px;
  border-radius: 3px;
}
.win {
  background: #63dab2;
}
.loss {
  background: #ff8186;
}
.edit {
  width: 100px;
  height: 30px;
  border-radius: 7px;
  background: #262332;
  color: var(--color-accent);
  font-size: 14px;
  font-weight: 700;
}
</style>
