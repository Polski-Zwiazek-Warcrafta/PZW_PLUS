<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { health } from '../../api/client';
const state = ref<'ready' | 'loading' | 'offline'>('loading');

async function checkApi() {
  state.value = 'loading';
  try {
    state.value = (await health()).ready ? 'ready' : 'offline';
  } catch {
    state.value = 'offline';
  }
}

onMounted(checkApi);
</script>
<template>
  <div role="status" class="text-xs mb-3" :class="state">
    {{
      state === 'ready'
        ? 'Połączono z serwerem ligi'
        : state === 'loading'
          ? 'Łączenie…'
          : 'Serwer niedostępny'
    }}
    <button v-if="state === 'offline'" class="block underline" @click="checkApi">
      Spróbuj ponownie
    </button>
  </div>
</template>
