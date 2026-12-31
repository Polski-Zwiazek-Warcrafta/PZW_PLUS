<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../stores/auth';
import { useLobby } from '../stores/lobby';
import LoginDialog from '../components/shared/LoginDialog.vue';
import { adminLinks, playerLinks } from '../router';
import ApiStatus from '../components/shared/ApiStatus.vue';
const auth = useAuth();
const lobby = useLobby();
const showLogin = ref(false);
const router = useRouter();
const open = ref(false);

function refresh() {
  void auth.restore();
}

onMounted(() => {
  refresh();
  window.addEventListener('focus', refresh);
});

onUnmounted(() => window.removeEventListener('focus', refresh));

watch(
  () => auth.authenticated,
  (active) => {
    if (!active && router.currentRoute.value.meta.admin) void router.replace('/');
  },
);

function closeLogin() {
  showLogin.value = false;
  auth.error = '';
}

function loginSuccess() {
  closeLogin();
  void router.push('/sezony');
}
</script>
<template>
  <div class="shell">
    <button class="mobile" :disabled="lobby.locked" :aria-expanded="open" @click="open = !open">
      {{ open ? 'Zamknij' : 'Menu' }}
    </button>
    <aside
      :class="{ open: open && !lobby.locked, locked: lobby.locked }"
      :inert="lobby.locked || undefined"
    >
      <RouterLink to="/" class="logo" @click="open = false"
        >PZW<span>+</span><small>Polski Związek Warcrafta</small></RouterLink
      >
      <nav>
        <RouterLink v-for="name in playerLinks" :key="name" :to="{ name }" @click="open = false">{{
          name
        }}</RouterLink>
        <template v-if="auth.authenticated"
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

        <ApiStatus />
        <p v-if="auth.error && !showLogin" role="alert">{{ auth.error }}</p>
        <button
          v-if="auth.authenticated"
          class="btn"
          :disabled="auth.pending"
          @click="
            open = false;
            auth.logout();
          "
        >
          Wyloguj
        </button>
        <button
          v-else
          class="btn"
          @click="
            open = false;
            showLogin = true;
          "
        >
          Zaloguj jako streamer
        </button>
      </footer>
    </aside>
    <main><slot v-if="!router.currentRoute.value.meta.admin || auth.authenticated" /></main>
    <LoginDialog v-if="showLogin" @close="closeLogin" @success="loginSuccess" />
  </div>
</template>
