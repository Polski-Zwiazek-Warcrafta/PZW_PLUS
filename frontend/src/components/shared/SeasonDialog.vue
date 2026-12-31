<script setup lang="ts">
import { ref, computed } from 'vue';
import { createSeasonSchema, type CreateSeason, type SeasonPanel } from '@pzw/shared';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';
import BaseButton from '../base/BaseButton.vue';
const props = defineProps<{
  suggestion?: string;
  maps: SeasonPanel['maps'];
  busy: boolean;
  error: string;
}>();
const emit = defineEmits<{ close: []; start: [CreateSeason] }>();
const name = ref(props.suggestion ?? '');
const finalists = ref<number | string>(15);
const minimumGames = ref<number | string>(40);
const mapIds = ref(props.maps.map((m) => m.id));
const validation = ref('');
const count = computed(() => {
  const n = mapIds.value.length;
  return (
    n +
    ' ' +
    (n === 1
      ? 'mapa'
      : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)
        ? 'mapy'
        : 'map')
  );
});

function submit() {
  if (props.busy) return;
  const parsed = createSeasonSchema.safeParse({
    name: name.value,
    finalists: finalists.value,
    minimumGames: minimumGames.value,
    mapIds: mapIds.value,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    validation.value =
      issue?.path[0] === 'name'
        ? issue.message
        : issue?.path[0] === 'finalists'
          ? 'Wybierz minimum 6 finalistów. Liczba musi być podzielna przez 3.'
          : 'Podaj nieujemną, całkowitą liczbę gier.';
    return;
  }
  validation.value = '';
  emit('start', parsed.data);
}
</script>
<template>
  <BaseDialog class="season-dialog" title="Utwórz sezon" @close="!busy && emit('close')">
    <form novalidate @submit.prevent="submit" @input="validation = ''">
      <fieldset :disabled="busy" class="grid gap-6 min-w-0">
        <BaseInput
          v-model="name"
          name="name"
          label="Nazwa"
          autofocus
          required
          maxlength="100"
          placeholder="Sezon 1"
        />
        <div class="numbers grid gap-5 sm:grid-cols-2">
          <BaseInput
            v-model="finalists"
            name="finalists"
            label="Liczba finalistów"
            type="number"
            min="6"
            step="3"
            required
          />
          <BaseInput
            v-model="minimumGames"
            name="minimumGames"
            label="Minimum gier do TOP 4"
            type="number"
            min="0"
            step="1"
            required
          />
        </div>
        <div class="pool">
          <p class="font-bold mb-2">Pula map</p>
          <details v-if="maps.length">
            <summary>{{ count }}　▾</summary>
            <label v-for="map in maps" :key="map.id" class="flex items-center gap-3 p-2"
              ><input type="checkbox" v-model="mapIds" :value="map.id" />{{ map.name }}</label
            >
          </details>
          <p v-else class="rounded-lg bg-control p-4">0 map</p>
        </div>
        <b class="text-[#ffce60] mt-3"
          >Po starcie nie zmienisz liczby finalistów ani progu TOP 4.</b
        >
        <p>Możesz prowadzić tylko jeden sezon jednocześnie.</p>
        <p v-if="validation || error" role="alert" class="text-[#ff9595]">
          {{ validation || error }}
        </p>
        <div class="actions flex flex-wrap gap-3 justify-between mt-4">
          <BaseButton class="sm:w-36" @click="emit('close')">Anuluj</BaseButton>
          <BaseButton type="submit" class="sm:w-64" tone="primary" :busy="busy"
            >Rozpocznij sezon</BaseButton
          >
        </div>
      </fieldset>
    </form>
  </BaseDialog>
</template>
<style scoped>
.season-dialog {
  width: min(680px, 94vw);
  border-color: #343442;
  line-height: normal;
}
.season-dialog :deep(header button) {
  width: 34px;
  height: 32px;
  padding: 0;
  border-radius: 7px;
  background: #262332;
  color: #beaaff;
  font-size: 14px;
}
.season-dialog :deep(header h2) {
  font-size: 24px;
}
.season-dialog :deep(label),
.pool > p:first-child {
  color: #a4acbf;
  font-size: 15px;
  line-height: 18px;
}
.season-dialog :deep(input:not([type='checkbox'])),
details,
.pool > p:last-child {
  font-size: 17px;
  font-weight: 400;
  background: #21212a;
  margin-top: 10px;
  border-radius: 8px;
  min-height: 52px;
  padding: 16px;
  line-height: 20px;
}
summary {
  cursor: pointer;
  list-style: none;
}
fieldset > b {
  color: #f9cb65;
  font-size: 15px;
}
.actions .btn {
  height: 46px;
  padding: 0 12px;
}
@media (min-width: 740px) {
  .season-dialog :deep(header) {
    height: 86px;
    padding: 0 27px;
  }
  .season-dialog :deep(header button) {
    margin-top: -4px;
  }
  .season-dialog :deep(.p-6) {
    padding: 39px 27px 30px;
  }
  fieldset {
    gap: 0;
  }
  fieldset > label,
  .pool,
  .numbers {
    margin-right: 4px;
  }
  .numbers {
    margin-top: 35px;
    grid-template-columns: 302fr 294fr;
    gap: 24px;
  }
  .pool {
    margin-top: 30px;
  }
  fieldset > b {
    margin-top: 55px;
    line-height: 18px;
  }
  fieldset > p {
    margin-top: 27px;
    line-height: 19px;
    color: #a4acbf;
  }
  fieldset > p[role='alert'] {
    color: #ff9595;
  }
  .actions {
    margin-top: 67px;
  }
  .actions button:first-child {
    width: 150px;
  }
  .actions button:last-child {
    width: 277px;
    color: #09090d;
  }
}
</style>
