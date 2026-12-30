<script setup lang="ts">
import { onMounted, ref } from 'vue';

const state = ref<'loading' | 'ready' | 'offline'>('loading');

async function checkApi() {
  state.value = 'loading';
  try {
    const response = await fetch('/api/health', { signal: AbortSignal.timeout(5000) });
    state.value = response.ok && (await response.json()).ready === true ? 'ready' : 'offline';
  } catch {
    state.value = 'offline';
  }
}

onMounted(checkApi);
</script>

<template>
  <main>
    <header>Warcraft III <span>/</span> 3v3</header>
    <h1>PZW<span>+</span></h1>
    <p>Polski Związek Warcrafta</p>
    <footer role="status" :class="state">
      <template v-if="state === 'ready'">Połączono z serwerem ligi</template>
      <template v-else-if="state === 'loading'">Łączenie z serwerem ligi…</template>
      <template v-else>
        Serwer ligi jest niedostępny
        <button @click="checkApi">Spróbuj ponownie</button>
      </template>
    </footer>
  </main>
</template>

<style>
body {
  margin: 0;
  background: #08080d;
  color: #fafaff;
  font:
    18px system-ui,
    sans-serif;
}
main {
  min-height: 100svh;
  display: grid;
  place-content: center;
  justify-items: center;
  background: radial-gradient(ellipse at 50% 40%, #241b3c, transparent 65%);
  text-align: center;
}
header {
  text-transform: uppercase;
  letter-spacing: 0.22em;
  font-size: 0.75rem;
  font-weight: 700;
}
h1 {
  margin: 24px 0 0;
  font:
    italic 1000 clamp(80px, 16vw, 180px)/1 Arial,
    sans-serif;
  letter-spacing: -0.08em;
}
span {
  color: #beaaff;
}
p {
  margin: 12px 0 52px;
  font-size: clamp(18px, 3vw, 28px);
}
footer {
  border-top: 1px solid #38334b;
  padding: 22px 18px;
  font-size: 15px;
  color: #bab7cc;
}
footer::before {
  content: '';
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: currentColor;
  margin-right: 10px;
}
.ready {
  color: #82f8b5;
}
.offline {
  color: #ff9ba7;
}
button {
  display: block;
  margin: 20px auto;
  padding: 12px 22px;
  background: #beaaff;
  color: #110f1b;
  border: 0;
  border-radius: 8px;
  font-weight: bold;
  cursor: pointer;
}
</style>
