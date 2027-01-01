<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { health } from '../../api/client';

// Only a problem is worth showing, a working connection stays silent.
const offline = ref(false);

async function checkApi() {
  offline.value = false;
  try {
    offline.value = !(await health()).ready;
  } catch {
    offline.value = true;
  }
}

onMounted(checkApi);
</script>
<template>
  <div v-if="offline" role="status" class="offline text-xs mb-3">
    Serwer niedostępny
    <button class="block underline" @click="checkApi">Spróbuj ponownie</button>
  </div>
</template>
