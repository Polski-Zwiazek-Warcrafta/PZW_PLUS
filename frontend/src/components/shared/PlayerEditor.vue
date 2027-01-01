<script setup lang="ts">
import { ref } from 'vue';
import type { AdminPlayer, PlayerInput } from '@pzw/shared';
import { useAuth } from '../../stores/auth';
import PlayerDetails from './PlayerDetails.vue';
import PlayerDialog from './PlayerDialog.vue';

// Adds or edits a profile outside of the lobby, with its history and chat accounts.
const props = defineProps<{ profile?: Omit<AdminPlayer, 'accounts'> | null }>();
const emit = defineEmits<{
  close: [];
  saved: [players: AdminPlayer[]];
  changed: [players: AdminPlayer[]];
}>();
const auth = useAuth();
const busy = ref(false);
const error = ref('');
const view = ref<'history' | 'accounts'>();

async function save(input: PlayerInput) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  try {
    emit('saved', await auth.savePlayer(input, props.profile?.id));
  } catch (e) {
    error.value =
      e instanceof Error && e.message === 'listening'
        ? 'Najpierw zakończ zapisy w zakładce Lobby.'
        : 'Nie udało się zapisać gracza. Spróbuj ponownie.';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <PlayerDialog
    :profile="profile ?? null"
    action="Dodaj gracza"
    :busy="busy"
    :error="error"
    @close="emit('close')"
    @save="save"
    @history="view = 'history'"
    @accounts="view = 'accounts'"
  />
  <PlayerDetails
    v-if="view && profile"
    :id="profile.id"
    :view="view"
    :nick="profile.nick"
    @close="view = undefined"
    @changed="(players) => emit('changed', players)"
  />
</template>
