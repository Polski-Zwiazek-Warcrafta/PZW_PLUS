<script setup lang="ts">
import { computed, ref } from 'vue';
import { createSeasonSchema, type CreateSeason } from '@pzw/shared';
import BaseInput from '../base/BaseInput.vue';
import BaseButton from '../base/BaseButton.vue';

const props = defineProps<{ suggestion: string; active: boolean; busy: boolean; error: string }>();
const emit = defineEmits<{ start: [CreateSeason]; edit: [] }>();
const name = ref(props.suggestion);
const finalists = ref<number | string>(15);
const minimumGames = ref<number | string>(40);
const parsed = computed(() =>
  createSeasonSchema.safeParse({
    name: name.value,
    finalists: finalists.value,
    minimumGames: minimumGames.value,
  }),
);
const errors = computed(() =>
  parsed.value.success ? {} : parsed.value.error.flatten().fieldErrors,
);
const blocked = computed(() => props.active || props.busy);

function submit() {
  if (blocked.value || !parsed.value.success) return;
  emit('start', parsed.value.data);
}
</script>
<template>
  <form novalidate @submit.prevent="submit" @input="emit('edit')">
    <fieldset :disabled="blocked" class="summary">
      <div>
        <BaseInput
          v-model="name"
          name="name"
          label="Nazwa sezonu"
          maxlength="100"
          required
          :aria-invalid="!!errors.name"
          :aria-describedby="errors.name ? 'season-name-error' : undefined"
        />
        <p v-if="errors.name" id="season-name-error" role="alert">{{ errors.name[0] }}</p>
      </div>
      <div>
        <BaseInput
          v-model="finalists"
          name="finalists"
          label="Liczba finalistów"
          type="number"
          min="6"
          step="3"
          required
          :aria-invalid="!!errors.finalists"
          :aria-describedby="errors.finalists ? 'finalists-error' : undefined"
        />
        <p v-if="errors.finalists" id="finalists-error" role="alert">
          Liczba finalistów musi wynosić co najmniej 6 i być podzielna przez 3.
        </p>
      </div>
      <div>
        <BaseInput
          v-model="minimumGames"
          name="minimumGames"
          label="Minimum gier do TOP 4 MMR"
          type="number"
          min="0"
          step="1"
          required
          :aria-invalid="!!errors.minimumGames"
          :aria-describedby="errors.minimumGames ? 'games-error' : undefined"
        />
        <p v-if="errors.minimumGames" id="games-error" role="alert">
          Podaj nieujemną, całkowitą liczbę gier.
        </p>
      </div>
    </fieldset>
    <p class="hint" v-if="!error">
      {{
        active
          ? 'Najpierw zakończ bieżący sezon.'
          : 'Tych ustawień nie można zmieniać podczas trwania sezonu.'
      }}
    </p>
    <p v-else class="hint" role="alert">{{ error }}</p>
    <BaseButton
      type="submit"
      :disabled="blocked || !parsed.success"
      :busy="busy"
      :tone="active ? 'secondary' : 'primary'"
      >Utwórz sezon</BaseButton
    >
  </form>
</template>
<style scoped>
form {
  display: flex;
  flex-direction: column;
}
.summary {
  min-width: 0;
  margin-top: 48px;
  display: grid;
  gap: 28px;
  line-height: 18px;
}
.summary :deep(input:not([type='checkbox'])) {
  font-weight: 700;
  font-size: 18px;
  color: #f4f6fc;
  background: #1c1c24;
  margin-top: 11px;
  padding: 17px 18px;
  line-height: 21px;
}
.summary :deep(input[aria-invalid='true']) {
  outline: 1px solid #ff9595;
}
.summary p {
  margin-top: 8px;
  font-size: 14px;
}
.hint {
  margin: 127px 0 69px;
  color: #f9cb65;
  font-size: 15px;
  line-height: 18px;
  font-weight: 700;
}
[role='alert'] {
  color: #ff9595;
}
button {
  height: 46px;
}
@media (max-width: 1300px) {
  .hint {
    margin: 36px 0;
  }
  .summary {
    margin-top: 24px;
  }
}
</style>
