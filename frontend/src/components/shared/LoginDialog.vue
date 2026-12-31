<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { useAuth } from '../../stores/auth';
import BaseInput from '../base/BaseInput.vue';
import BaseButton from '../base/BaseButton.vue';
const emit = defineEmits<{ close: []; success: [] }>();
const auth = useAuth();
const dialog = ref<HTMLDialogElement>();
const login = ref('');
const password = ref('');

onMounted(() => {
  auth.error = '';
  dialog.value?.showModal();
});

async function submit() {
  if (await auth.login({ login: login.value, password: password.value })) emit('success');
  password.value = '';
}
</script>
<template>
  <dialog ref="dialog" aria-labelledby="login-title" class="login" closedby="none" @cancel.prevent>
    <div class="login-grid">
      <div class="illustration" aria-hidden="true">
        <b>PZW+</b><small>Polski Związek Warcrafta</small>
        <img src="../../assets/wieza.png" alt="" /><img
          src="../../assets/drzewiec.png"
          alt=""
        /><img src="../../assets/peon.png" alt="" />
      </div>
      <form @submit.prevent="submit">
        <div>
          <small>Panel streamera</small>
          <h2 id="login-title">Zaloguj się</h2>
        </div>
        <BaseInput
          v-model="login"
          name="login"
          autocomplete="username"
          required
          autofocus
          maxlength="256"
          placeholder="Twój login"
          label="Login"
        />
        <BaseInput
          v-model="password"
          name="password"
          type="password"
          autocomplete="current-password"
          maxlength="4096"
          required
          placeholder="••••••••••••"
          label="Hasło"
        />
        <p v-if="auth.error" role="alert">{{ auth.error }}</p>
        <BaseButton tone="primary" type="submit" :disabled="auth.pending">{{
          auth.pending ? 'Logowanie…' : 'Zaloguj się'
        }}</BaseButton>
        <button
          class="close-login"
          type="button"
          aria-label="Zamknij"
          :disabled="auth.pending"
          @click="emit('close')"
        >
          ×
        </button>
      </form>
    </div>
  </dialog>
</template>
<style scoped>
.login {
  width: min(1160px, 94vw);
  max-height: 94dvh;
  border: 0;
  border-radius: 14px;
  background: #101015;
}
.login-grid {
  display: grid;
  grid-template-columns: 43.1% 1fr;
}
.illustration {
  position: relative;
  background: #19152b;
  overflow: hidden;
  padding: 10%;
}
.illustration b {
  display: block;
  font-size: clamp(44px, 5.5vw, 64px);
  font-weight: 900;
  font-style: italic;
}
.illustration img {
  position: absolute;
  object-fit: contain;
  mix-blend-mode: screen;
  left: 3%;
  top: 26%;
  width: 43%;
  height: 65.56%;
}
.illustration img:nth-of-type(2) {
  left: 40%;
  top: 41%;
  width: 58%;
  height: 49.71%;
}
.illustration img:nth-of-type(3) {
  left: 25%;
  top: 70.6%;
  width: 33%;
  height: 25.94%;
}
form {
  display: grid;
  align-content: center;
  gap: 20px;
  min-width: 0;
  padding: clamp(36px, 6vw, 78px) 11%;
  min-height: min(694px, 78dvh);
}
h2 {
  font-size: clamp(32px, 4vw, 46px);
  margin: 14px 0 20px;
}
form :deep(input) {
  background: #1c1c26;
}
form :deep(.primary) {
  margin-top: 18px;
}
.close-login {
  position: absolute;
  top: 10px;
  right: 16px;
  font-size: 24px;
  color: #beaaff;
}
p {
  color: #ff9595;
}
@media (max-width: 740px) {
  .illustration {
    display: none;
  }
  .login-grid {
    display: block;
  }
  form {
    padding: 42px 24px;
    min-height: auto;
  }
}
</style>
