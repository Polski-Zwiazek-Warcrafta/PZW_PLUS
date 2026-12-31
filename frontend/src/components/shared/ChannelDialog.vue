<script setup lang="ts">
import { ref } from 'vue';
import { channelInputSchema } from '@pzw/shared';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';

const props = defineProps<{ channel?: string; busy?: boolean; error?: string }>();
const emit = defineEmits<{ close: []; save: [channel: string] }>();
const name = ref(props.channel ?? '');
const warning = ref('');

function submit() {
  if (props.busy) return;
  const parsed = channelInputSchema.safeParse({ channel: name.value });
  warning.value = parsed.success
    ? ''
    : 'Podaj nazwę kanału, np. krolu, albo adres twitch.tv/krolu.';
  if (parsed.success) emit('save', parsed.data.channel);
}
</script>
<template>
  <BaseDialog
    class="panel-dialog"
    :title="channel ? 'Zmień kanał' : 'Połącz kanał'"
    @close="!busy && emit('close')"
  >
    <form novalidate @submit.prevent="submit">
      <BaseInput
        v-model="name"
        label="Kanał Twitch"
        name="channel"
        placeholder="Nazwa kanału"
        autocomplete="off"
        required
        autofocus
        :disabled="busy"
      />
      <p class="note">Wystarczy nazwa. Klucz transmisji i hasło nie są potrzebne.</p>
      <p v-if="warning || error" role="alert">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton
        ><BaseButton type="submit" tone="primary" :busy="busy">Połącz</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.panel-dialog .note {
  margin-top: 16px;
  font-size: 15px;
}
.actions button {
  flex: 0 1 166px;
}
.actions button:last-child {
  flex-basis: 297px;
}
</style>
