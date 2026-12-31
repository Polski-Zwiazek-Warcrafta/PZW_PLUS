<script setup lang="ts">
import type { Side } from '@pzw/shared';
import { signed } from '../../text';
import ConfirmDialog from './ConfirmDialog.vue';

// Confirms a result before it changes any rating. Points are known only for a match in a lobby.
defineProps<{
  winner: Side;
  place: string;
  players: string[];
  points?: { win: number; loss: number };
  busy?: boolean;
  error?: string;
}>();
defineEmits<{ close: []; confirm: [] }>();
</script>
<template>
  <ConfirmDialog
    class="panel-dialog result-dialog"
    :title="'Potwierdź wygraną ' + winner"
    action="Potwierdź wynik"
    tone="primary"
    :busy="busy"
    @close="$emit('close')"
    @confirm="$emit('confirm')"
  >
    <small>{{ place }}</small>
    <h3>Drużyna {{ winner }}　/　{{ players.join('　/　') }}</h3>
    <p v-if="points" class="points">
      Wygrani {{ signed(points.win) }} pkt　/　Przegrani {{ signed(points.loss) }} pkt
    </p>
    <p>Wynik zapiszesz dopiero po potwierdzeniu.</p>
    <p v-if="error" role="alert">{{ error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.result-dialog {
  width: min(675px, 94vw);
}
.result-dialog :deep(.p-6) {
  gap: 0;
  padding: 32px 28px;
}
h3 {
  margin: 18px 0 22px;
  font-size: 24px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.panel-dialog .points {
  margin-bottom: 18px;
  color: #63dab2;
  font-size: 15px;
  font-weight: 700;
}
.result-dialog :deep(.actions button) {
  flex: 0 1 210px;
}
.result-dialog :deep(.actions button:last-child) {
  flex-basis: 303px;
}
</style>
