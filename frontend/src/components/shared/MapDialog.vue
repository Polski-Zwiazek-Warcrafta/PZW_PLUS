<script setup lang="ts">
import { ref } from 'vue';
import { mapInputSchema, type LeagueMap, type MapInput } from '@pzw/shared';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';
import BaseButton from '../base/BaseButton.vue';

const props = defineProps<{ map: LeagueMap | null; busy: boolean; error: string }>();
const emit = defineEmits<{ close: []; save: [MapInput] }>();
const name = ref(props.map?.name ?? '');
const image = ref(props.map?.image ?? null);
const reading = ref(false);
const warning = ref('');
const dragging = ref(false);

async function upload(file?: File) {
  dragging.value = false;
  if (!file || props.busy || reading.value) return;
  warning.value = '';
  if (
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  ) {
    warning.value = 'Wybierz PNG, JPG lub WebP do 10 MB.';
    return;
  }
  reading.value = true;
  try {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, 768 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error();
      ctx.fillStyle = '#1a1a23';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      image.value = canvas.toDataURL('image/jpeg', 0.86);
    } finally {
      bitmap.close();
    }
  } catch {
    warning.value = 'Nie udało się wczytać zdjęcia. Wybierz inny plik.';
  } finally {
    reading.value = false;
  }
}

function select(event: Event) {
  const input = event.target as HTMLInputElement;
  void upload(input.files?.[0]);
  input.value = '';
}

function submit() {
  if (reading.value || props.busy || warning.value) return;
  const result = mapInputSchema.safeParse({ name: name.value, image: image.value });
  if (!result.success) {
    warning.value = 'Sprawdź nazwę i miniaturę mapy.';
    return;
  }
  emit('save', result.data);
}
</script>
<template>
  <BaseDialog
    class="map-dialog"
    :title="map ? 'Edytuj mapę' : 'Dodaj mapę'"
    @close="!busy && emit('close')"
  >
    <form @submit.prevent="submit">
      <BaseInput
        v-model="name"
        name="name"
        label="Nazwa mapy"
        placeholder="Wpisz nazwę"
        maxlength="80"
        required
        autofocus
        :disabled="busy"
      />
      <label class="upload"
        >Miniatura mapy
        <span
          class="drop"
          :class="{ dragging }"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="upload($event.dataTransfer?.files[0])"
        >
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            class="sr-only"
            :disabled="reading || busy"
            @change="select"
          />
          <img v-if="image" :src="image" alt="Podgląd miniatury" />
          <strong v-else>Przeciągnij zdjęcie lub wybierz plik</strong>
          <b>{{ reading ? 'Wczytywanie…' : image ? 'Zmień zdjęcie' : 'Wybierz zdjęcie' }}</b>
          <span>PNG, JPG lub WEBP</span>
        </span></label
      >
      <button
        type="button"
        class="mt-3 text-accent"
        v-if="image || warning"
        :disabled="busy || reading"
        @click="
          image = null;
          warning = '';
        "
      >
        Usuń zdjęcie
      </button>
      <p v-if="warning || error" role="alert" class="mt-4 text-[#ff9595]">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton
        ><BaseButton
          type="submit"
          tone="primary"
          :busy="busy"
          :disabled="busy || reading || !!warning || !name.trim()"
          >{{ map ? 'Zapisz zmiany' : 'Dodaj mapę' }}</BaseButton
        >
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.map-dialog {
  width: min(650px, 94vw);
}
.map-dialog :deep(header) {
  height: 86px;
}
.map-dialog :deep(h2) {
  font-size: 24px;
}
.map-dialog :deep(header button) {
  width: 34px;
  height: 32px;
  padding: 0;
  color: var(--color-accent);
}
.map-dialog :deep(.p-6) {
  padding: 38px 27px 32px;
}
.map-dialog :deep(input[name='name']) {
  height: 52px;
}
.upload {
  display: block;
  margin-top: 41px;
}
.drop {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  justify-content: space-evenly;
  gap: 8px;
  background: var(--color-control);
  min-height: 238px;
  padding: 12px;
  border-radius: 12px;
  margin-top: 16px;
  cursor: pointer;
}
.drop:focus-within,
.drop:hover,
.dragging {
  outline: 2px solid var(--color-accent);
}
.drop strong,
.drop b {
  color: #f4f6fc;
  font-size: 19px;
}
.drop b {
  font-size: 16px;
}
.drop span {
  font-weight: 400;
}
.drop img {
  height: 145px;
  object-fit: contain;
}
.actions {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  margin-top: 46px;
}
.actions button {
  width: 180px;
  height: 46px;
  padding: 6px;
}
.actions button:last-child {
  width: 244px;
}
@media (max-width: 600px) {
  .map-dialog :deep(.p-6) {
    padding: 20px;
  }
  .actions,
  .upload {
    margin-top: 20px;
  }
}
</style>
