<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { usePreview } from '../stores/preview';
import { adminLinks, playerLinks } from '../router';
import ApiStatus from '../components/shared/ApiStatus.vue';
const preview = usePreview();
const router = useRouter();
const open = ref(false);

function toggle() {
  preview.streamer = !preview.streamer;
  open.value = false;
  if (adminLinks.includes(String(router.currentRoute.value.name))) void router.push('/');
}
</script>
<template>
  <div class="shell">
    <button class="mobile" :aria-expanded="open" @click="open = !open">
      {{ open ? 'Zamknij' : 'Menu' }}
    </button>
    <aside :class="{ open }">
      <RouterLink to="/" class="logo" @click="open = false"
        >PZW<span>+</span><small>Polski Związek Warcrafta</small></RouterLink
      >
      <nav>
        <RouterLink v-for="name in playerLinks" :key="name" :to="{ name }" @click="open = false">{{
          name
        }}</RouterLink>
        <template v-if="preview.streamer"
          ><small>Panel streamera</small
          ><RouterLink
            v-for="name in adminLinks"
            :key="name"
            :to="{ name }"
            @click="open = false"
            >{{ name }}</RouterLink
          ></template
        >
      </nav>
      <footer>
        <img
          src="../assets/skillissue.png"
          width="119"
          height="124"
          class="mx-auto mb-4"
          alt="Skill issue"
        />

        <ApiStatus /><button class="btn" @click="toggle">
          Widok {{ preview.streamer ? 'gracza' : 'streamera' }}
        </button>
      </footer>
    </aside>
    <main><slot /></main>
  </div>
</template>
