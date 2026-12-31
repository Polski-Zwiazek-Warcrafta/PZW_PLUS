<script setup lang="ts">
defineProps<{ open: boolean; busy?: boolean; disabled?: boolean }>();
defineEmits<{ toggle: [] }>();
</script>
<template>
  <div class="control" :class="{ open }">
    <small>Lobby　/　{{ open ? 'Nasłuchiwanie !join' : 'Twitch' }}</small>
    <button type="button" :disabled="busy || disabled" :aria-busy="busy" @click="$emit('toggle')">
      {{ open ? 'Zakończ zapisy' : 'Start zapisów' }}
    </button>
  </div>
</template>
<style scoped>
.control {
  display: flex;
  flex-direction: column;
  gap: 15px;
  height: 151px;
  padding: 18px 15px 15px;
  border-radius: 15px;
  background: #10261f;
}
.control small {
  padding-left: 5px;
  color: #93f9ca;
  font-size: 15px;
  line-height: 18px;
}
.control button {
  flex: 1;
  border-radius: 11px;
  background: #82f8b5;
  color: #0c1110;
  font-size: 30px;
  font-weight: 900;
  font-style: italic;
  text-transform: uppercase;
}
.control button:hover:enabled {
  filter: brightness(1.08);
}
.open {
  background: #30161e;
}
.open small {
  color: #ff9fac;
}
.open button {
  background: #ff6278;
}
</style>
