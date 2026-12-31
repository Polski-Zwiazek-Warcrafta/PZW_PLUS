<script setup lang="ts">
import { ref } from 'vue';
import type { Rank } from '@pzw/shared';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';
import BaseButton from '../base/BaseButton.vue';

const props = defineProps<{
  rank: Rank | null;
  busy: boolean;
  error: string;
  removable?: boolean;
}>();
const emit = defineEmits<{ close: []; save: [Rank]; remove: [] }>();
const name = ref(props.rank?.name ?? '');
const short = ref(props.rank?.short ?? '');
const threshold = ref<number | string>(props.rank?.threshold ?? '');
const image = ref(props.rank?.image);
const reading = ref(false);
const warning = ref('');

async function upload(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  warning.value = '';
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    warning.value = 'Wybierz grafikę PNG, JPG lub WebP.';
    return;
  }
  reading.value = true;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 128 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error();
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      image.value = canvas.toDataURL('image/png');
    } finally {
      bitmap.close();
    }
  } catch {
    warning.value = 'Nie udało się wczytać grafiki.';
  } finally {
    reading.value = false;
  }
}

function submit() {
  if (props.busy || reading.value) return;
  if (threshold.value === '') {
    warning.value = 'Podaj próg MMR.';
    return;
  }
  warning.value = '';
  emit('save', {
    name: name.value.trim(),
    short: short.value.trim(),
    threshold: Number(threshold.value),
    ...(image.value ? { image: image.value } : {}),
  });
}
</script>
<template>
  <BaseDialog
    class="panel-dialog rank-dialog"
    :title="rank ? 'Edytuj rangę' : 'Dodaj rangę'"
    @close="!busy && emit('close')"
  >
    <form @submit.prevent="submit">
      <div class="names">
        <BaseInput
          v-model="name"
          label="Pełna nazwa"
          name="name"
          maxlength="40"
          required
          autofocus
          :disabled="busy"
        />
        <BaseInput
          v-model="short"
          label="Skrót"
          name="short"
          maxlength="8"
          required
          :disabled="busy"
        />
      </div>
      <BaseInput
        v-model="threshold"
        label="Próg MMR"
        name="threshold"
        type="number"
        step="1"
        required
        :disabled="busy"
      />
      <label class="picture"
        >Grafika rangi　/　opcjonalnie<span class="drop"
          ><img v-if="image" :src="image" alt="Podgląd rangi" />{{
            reading ? 'Wczytywanie…' : image ? 'Zmień zdjęcie' : 'Wybierz zdjęcie'
          }}<input
            type="file"
            class="sr-only"
            accept="image/png,image/jpeg,image/webp"
            :disabled="busy || reading"
            @change="upload" /></span
      ></label>
      <div class="extras">
        <button v-if="image" type="button" :disabled="busy || reading" @click="image = undefined">
          Usuń zdjęcie
        </button>
        <button
          v-if="rank && removable"
          type="button"
          class="remove"
          :disabled="busy"
          @click="emit('remove')"
        >
          Usuń rangę
        </button>
      </div>
      <p v-if="warning || error" role="alert">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton
        ><BaseButton type="submit" tone="primary" :busy="busy" :disabled="busy || reading"
          >Zapisz rangę</BaseButton
        >
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.rank-dialog {
  width: min(660px, 94vw);
}
.names {
  display: grid;
  grid-template-columns: 375fr 203fr;
  gap: 22px;
  margin-bottom: 28px;
}
.picture {
  display: block;
  margin-top: 42px;
}
.drop {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 24px;
  height: 150px;
  margin-top: 18px;
  border-radius: 12px;
  background: var(--color-control);
  color: #f4f6fc;
  font-size: 16px;
  cursor: pointer;
}
.drop:is(:hover, :focus-within) {
  outline: 2px solid var(--color-accent);
}
.drop img {
  width: 90px;
  height: 90px;
  object-fit: contain;
}
.extras {
  display: flex;
  justify-content: space-between;
  margin-top: 12px;
  font-weight: 700;
  font-size: 15px;
  color: var(--color-accent);
}
.remove {
  margin-left: auto;
  color: #ff8186;
}
.actions button {
  width: 150px;
}
.actions button:last-child {
  width: 277px;
}
</style>
