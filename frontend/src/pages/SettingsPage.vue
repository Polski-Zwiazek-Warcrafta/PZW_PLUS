<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { settingsSchema, type Settings } from '@pzw/shared';
import { useAuth } from '../stores/auth';
import BaseInput from '../components/base/BaseInput.vue';
import BaseButton from '../components/base/BaseButton.vue';
import BaseDialog from '../components/base/BaseDialog.vue';
import Toast from '../components/shared/Toast.vue';
const auth = useAuth();
const data = ref<Settings>();
const links = ref<Settings['links']>();
const season = ref('');
const dialog = ref<'score'>();
const score = ref({ win: 3, bonus: 4, loss: -1 });
const error = ref('');
const busy = ref(false);
const notice = ref('');
const hosts = {
  Twitch: 'twitch.tv',
  YouTube: 'youtube.com',
  Discord: 'discord.gg',
  Liquipedia: 'liquipedia.net',
};

async function load() {
  error.value = '';
  try {
    data.value = await auth.settings();
    links.value = { ...data.value.links };
  } catch {
    error.value = 'Nie udało się pobrać ustawień.';
  }
}

onMounted(() => {
  void load();

  void auth
    .seasonPanel()
    .then((p) => {
      season.value = p.active?.name ?? '';
    })
    .catch(() => {});
});

function show(mode?: 'score') {
  if (busy.value) return;
  error.value = '';
  dialog.value = mode;
  if (mode === 'score' && data.value) {
    const { win, bonus, loss } = data.value;
    score.value = { win, bonus, loss };
  }
}

async function save() {
  if (!data.value || busy.value) return;
  const draft = { ...data.value };
  if (dialog.value === 'score') Object.assign(draft, score.value);
  else if (links.value) draft.links = links.value;
  const parsed = settingsSchema.safeParse(draft);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    error.value =
      issue?.code === 'custom' ? issue.message : 'Sprawdź wymagane pola i liczby całkowite.';
    return;
  }
  busy.value = true;
  error.value = '';
  try {
    data.value = await auth.saveSettings(parsed.data);
    notice.value = 'Zapisano zmiany';
    dialog.value = undefined;
  } catch (e) {
    error.value =
      e instanceof Error && e.message === 'conflict'
        ? 'Ustawienia zmieniły się w innej sesji. Odśwież stronę.'
        : 'Nie udało się zapisać ustawień.';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <header class="settings-head">
    <small>{{ season ? season + '　/　' : '' }}Panel streamera</small>
    <h1>Ustawienia</h1>
    <p>Profil prowadzącego i linki widoczne na stronie ligi</p>
  </header>
  <section v-if="!data || !links">
    <p v-if="error" role="alert">{{ error }}</p>
    <BaseButton v-if="error" @click="load">Spróbuj ponownie</BaseButton>
    <p v-else>Ładowanie ustawień…</p>
  </section>
  <div v-else class="settings">
    <section>
      <h2>Konto streamera</h2>
      <div class="account">
        <img src="../assets/graczreakcja.png" alt="" />
        <div>
          <h3>KroLu</h3>
          <small>Organizator ligi</small>
        </div>
      </div>
      <h2>Administratorzy</h2>
      <p>KroLu</p>
      <div class="controls">
        <BaseButton @click="show('score')">Punktacja</BaseButton>
      </div>
      <BaseButton @click="auth.logout" :busy="auth.pending">Wyloguj</BaseButton>
    </section>
    <section>
      <h2>Linki społeczności</h2>
      <form @submit.prevent="save" class="grid gap-7">
        <BaseInput
          v-for="(host, k) in hosts"
          :key="k"
          v-model="links[k]"
          :label="k"
          :placeholder="host + '/…'"
          type="url"
          maxlength="499"
        />
        <p v-if="error && !dialog" role="alert">{{ error }}</p>
        <BaseButton tone="primary" type="submit" :busy="busy">Zapisz zmiany</BaseButton>
      </form>
    </section>
    <BaseDialog v-if="dialog" class="score" title="Punktacja ligowa" @close="show()">
      <form @submit.prevent="save" class="grid gap-7">
        <BaseInput
          v-for="(label, k) in {
            win: 'Zwycięstwo',
            bonus: 'Zwycięstwo mimo bardzo dużej przewagi rywala',
            loss: 'Porażka',
          }"
          :key="k"
          v-model="score[k]"
          :name="k"
          :label="label"
          type="number"
          required
        />
        <p>Obowiązuje w kolejnych meczach ligowych.</p>
        <p role="alert" v-if="error">{{ error }}</p>
        <div class="actions">
          <BaseButton :disabled="busy" @click="show()">Anuluj</BaseButton
          ><BaseButton tone="primary" type="submit" :disabled="busy" :busy="busy"
            >Zapisz</BaseButton
          >
        </div>
      </form>
    </BaseDialog>
    <Toast v-if="notice && !dialog" @close="notice = ''">{{ notice }}</Toast>
  </div>
</template>
<style scoped>
.settings {
  display: grid;
  grid-template-columns: minmax(0, 976fr) minmax(320px, 554fr);
  gap: 24px;
}
.settings section {
  padding: 24px 28px;
  border-radius: 14px;
  min-height: 824px;
}
.settings h2,
.settings :deep(dialog h2) {
  font-size: 24px;
  line-height: 29px;
  margin: 0 0 24px;
}
.settings p,
.settings-head p {
  color: #a4acbf;
}
.settings [role='alert'] {
  color: #ff9595;
}
.account {
  display: flex;
  align-items: center;
  gap: 6%;
  min-height: 309px;
  border-bottom: 1px solid #27272f;
  margin: 0 -28px 36px;
  padding: 0 35px;
}
.account img {
  width: min(42%, 246px);
  height: 192px;
  object-fit: contain;
}
.account h3 {
  font-size: clamp(24px, 3vw, 42px);
}
.controls,
.actions {
  display: flex;
  gap: 20px;
  flex-wrap: wrap;
}
.controls {
  margin: 60px 0 122px;
}
.controls button {
  width: min(215px, 100%);
}
.settings section form {
  margin-top: 48px;
}
.settings section form button {
  margin-top: 184px;
}
.settings :deep(input:not([type='file'])) {
  height: 52px;
  margin-top: 10px;
}
.settings :deep(dialog header) {
  height: 86px;
  padding: 0 27px;
}
.settings :deep(dialog header h2) {
  margin: 0;
}
.settings :deep(dialog header button) {
  width: 34px;
  height: 32px;
  padding: 0;
  color: #beaaff;
}
.settings :deep(dialog .p-6) {
  padding: 40px 27px 30px;
  gap: 0;
}
.score {
  width: min(610px, 94vw);
}
.actions {
  justify-content: space-between;
  margin-top: 20px;
}
.actions button {
  width: min(150px, 100%);
}
.actions button:last-child {
  width: min(277px, 100%);
}
@media (min-width: 1200px) {
  .settings-head {
    margin-top: calc(36px - min(2.6vw, 50px));
    min-height: 152px;
    line-height: normal;
  }
  .settings-head h1 {
    font-size: 55px;
    line-height: 67px;
    margin: 14px 0 12px;
  }
  .settings-head p {
    font-size: 18px;
  }
}
@media (max-width: 1300px) {
  .settings {
    grid-template-columns: 1fr;
  }
  .settings section {
    min-height: 0;
  }
  .controls {
    margin: 32px 0;
  }
  .settings section form button {
    margin-top: 12px;
  }
}
@media (max-width: 680px) {
  .settings :deep(dialog .p-6) {
    padding: 20px 12px;
  }
  .account {
    min-height: 190px;
  }
  .actions {
    gap: 8px;
  }
  .actions button,
  .actions button:last-child {
    width: 100%;
  }
}
</style>
