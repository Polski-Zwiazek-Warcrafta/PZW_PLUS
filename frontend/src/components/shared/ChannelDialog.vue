<script setup lang="ts">
import { ref } from 'vue';
import { channelInputSchema, youtubeInputSchema, type ChatPlatform } from '@pzw/shared';
import { platforms } from '../../text';
import BaseButton from '../base/BaseButton.vue';
import BaseDialog from '../base/BaseDialog.vue';
import BaseInput from '../base/BaseInput.vue';

const props = defineProps<{
  platform: ChatPlatform;
  channel?: string;
  busy?: boolean;
  error?: string;
}>();
const emit = defineEmits<{ close: []; save: [channel: string] }>();
const name = ref(props.channel ?? '');
const warning = ref('');
const sources = {
  twitch: {
    schema: channelInputSchema,
    hint: 'Podaj nazwę kanału, np. krolu, albo adres twitch.tv/krolu.',
  },
  youtube: {
    schema: youtubeInputSchema,
    hint: 'Podaj nazwę kanału, np. @KroLuYT, albo adres youtube.com/@KroLuYT.',
  },
};

function submit() {
  if (props.busy) return;
  const { schema, hint } = sources[props.platform];
  const parsed = schema.safeParse({ channel: name.value });
  warning.value = parsed.success ? '' : hint;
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
        :label="'Kanał ' + platforms[platform]"
        name="channel"
        placeholder="Nazwa kanału"
        autocomplete="off"
        required
        autofocus
        :disabled="busy"
      />
      <p v-if="warning || error" role="alert">{{ warning || error }}</p>
      <div class="actions">
        <BaseButton :disabled="busy" @click="emit('close')">Anuluj</BaseButton
        ><BaseButton type="submit" tone="primary" :busy="busy">Połącz</BaseButton>
      </div>
    </form>
  </BaseDialog>
</template>
<style scoped>
.actions button {
  flex: 0 1 166px;
}
.actions button:last-child {
  flex-basis: 297px;
}
</style>
