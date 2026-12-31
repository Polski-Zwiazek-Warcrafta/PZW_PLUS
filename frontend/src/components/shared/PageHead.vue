<script setup lang="ts">
defineProps<{ title: string; season?: string | null; place?: string }>();
</script>
<template>
  <header class="page-head">
    <div>
      <small>{{ season ? season + '　/　' : '' }}{{ place ?? 'Panel streamera' }}</small>
      <h1>{{ title }}</h1>
      <p v-if="$slots.default"><slot /></p>
    </div>
    <slot name="actions" />
  </header>
</template>
<style scoped>
.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px 24px;
}
p {
  font-size: 18px;
}
@media (min-width: 1200px) {
  .page-head {
    min-height: 152px;
    margin-top: calc(36px - min(2.6vw, 50px));
    align-items: flex-start;
    line-height: normal;
  }
  h1 {
    margin: 14px 0 12px;
    font-size: 55px;
    line-height: 67px;
  }
  .page-head > :slotted(*) {
    margin-top: 41px;
  }
}
</style>
