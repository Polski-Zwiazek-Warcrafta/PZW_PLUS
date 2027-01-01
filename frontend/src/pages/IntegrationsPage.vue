<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import type { Channel, ChatPlatform } from '@pzw/shared';
import { seasonName } from '../api/client';
import { useAuth } from '../stores/auth';
import { platforms } from '../text';
import BaseButton from '../components/base/BaseButton.vue';
import ChannelDialog from '../components/shared/ChannelDialog.vue';
import ConfirmDialog from '../components/shared/ConfirmDialog.vue';
import PageHead from '../components/shared/PageHead.vue';

const auth = useAuth();
const channels = ref<Channel[]>();
const season = ref('');
const failed = ref(false);
const busy = ref(false);
const error = ref('');
const mode = ref<'channel' | 'disconnect'>();
const platform = ref<ChatPlatform>('twitch');
const labels = {
  off: 'Niepołączono',
  connecting: 'Łączenie…',
  connected: 'Połączono',
  missing: 'Nie znaleziono kanału',
  waiting: 'Brak transmisji',
  key: 'Brak klucza API',
  quota: 'Limit wyczerpany',
};
const hints: Partial<Record<Channel['status'], string>> = {
  waiting: 'Czat połączy się sam, gdy ruszy publiczna transmisja.',
  key: 'Wpisz poprawny YOUTUBE_API_KEY w pliku .env na serwerze i uruchom go ponownie.',
  quota: 'Dzienny limit YouTube się skończył. Odnawia się około 9:00.',
};
const sources = computed(() =>
  (['twitch', 'youtube'] as const).map((name) => {
    const row = channels.value?.find((item) => item.platform === name);
    const status = row?.status ?? 'off';
    const working = name === 'twitch' ? 'Odbiera wiadomości' : 'Odbiera podczas zapisów';
    return {
      name,
      status,
      channel: row?.channel,
      hint: hints[status],
      reading: status === 'connected' ? working : 'Nie odbiera',
    };
  }),
);
const current = computed(() => sources.value.find((row) => row.name === platform.value)!);
let timer: ReturnType<typeof setInterval>;
let version = 0;

async function load() {
  if (busy.value) return;
  const current = ++version;
  try {
    const rows = await auth.integrations();
    if (current !== version) return;
    channels.value = rows;
    failed.value = false;
  } catch {
    if (current === version) failed.value = true;
  }
}

onMounted(async () => {
  void load();

  timer = setInterval(() => {
    if (!document.hidden) void load();
  }, 3000);

  season.value = await seasonName();
});

onUnmounted(() => clearInterval(timer));

function open(name: ChatPlatform, next: 'channel' | 'disconnect') {
  platform.value = name;
  error.value = '';
  mode.value = next;
}

async function change(request: () => Promise<Channel[]>) {
  if (busy.value) return;
  busy.value = true;
  error.value = '';
  version++;
  try {
    channels.value = await request();
    failed.value = false;
    mode.value = undefined;
  } catch {
    error.value = 'Nie udało się zapisać zmian. Spróbuj ponownie.';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <PageHead title="Integracje" :season="season">Obsługa zgłoszeń przez !join na czacie</PageHead>
  <section v-if="failed && !channels">
    <p role="alert">Nie udało się pobrać konfiguracji.</p>
    <BaseButton class="mt-4" @click="load">Spróbuj ponownie</BaseButton>
  </section>
  <section v-else-if="!channels" role="status">Ładowanie integracji…</section>
  <template v-else>
    <p v-if="failed" role="alert">Brak połączenia. Stan czatu może być nieaktualny.</p>
    <div class="sources">
      <section v-for="source in sources" :key="source.name" :class="source.name">
        <header>
          <h2>{{ platforms[source.name] }}</h2>
          <b :class="source.status" role="status">{{ labels[source.status] }}</b>
        </header>
        <dl>
          <div>
            <dt>Kanał</dt>
            <dd>{{ source.channel ?? 'Brak kanału' }}</dd>
          </div>
          <div>
            <dt>Czat</dt>
            <dd>{{ source.reading }}</dd>
          </div>
          <div>
            <dt>Komenda</dt>
            <dd>!join / !leave</dd>
          </div>
        </dl>
        <p v-if="source.hint" class="hint">{{ source.hint }}</p>
        <footer>
          <BaseButton
            :tone="source.channel ? 'secondary' : 'primary'"
            @click="open(source.name, 'channel')"
            >{{ source.channel ? 'Zmień kanał' : 'Połącz kanał' }}</BaseButton
          >
          <BaseButton v-if="source.channel" tone="danger" @click="open(source.name, 'disconnect')"
            >Rozłącz</BaseButton
          >
        </footer>
      </section>
    </div>
    <section class="shared">
      <div>
        <h2>Wspólna kolejka</h2>
        <p>Jedno zgłoszenie na gracza, nawet jeśli wpisze !join kilka razy.</p>
        <p>Zapisy otwierasz i zamykasz w zakładce Lobby.</p>
      </div>
      <RouterLink class="btn" to="/lobby">Lobby</RouterLink>
    </section>
  </template>
  <ChannelDialog
    v-if="mode === 'channel'"
    :platform="platform"
    :channel="current.channel ?? ''"
    :busy="busy"
    :error="error"
    @close="mode = undefined"
    @save="(channel) => change(() => auth.connectChannel(platform, channel))"
  />
  <ConfirmDialog
    v-if="mode === 'disconnect'"
    class="panel-dialog"
    :title="'Rozłączyć ' + platforms[platform] + '?'"
    action="Rozłącz"
    :busy="busy"
    @close="!busy && (mode = undefined)"
    @confirm="change(() => auth.disconnectChannel(platform))"
  >
    <p>
      Komendy !join i !leave przestaną działać na tym czacie. Zebrane zgłoszenia pozostaną bez
      zmian.
    </p>
    <p v-if="error" role="alert">{{ error }}</p>
  </ConfirmDialog>
</template>
<style scoped>
.sources {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 26px;
}
.sources section {
  display: flex;
  flex-direction: column;
  min-height: 465px;
  padding: 34px 32px;
  border-top: 6px solid var(--color-accent);
}
.sources .youtube {
  border-color: #ff8186;
}
section header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.sources h2 {
  margin: 0;
  font-size: 32px;
}
header b {
  color: #a4acbf;
}
header .connected {
  color: #63dab2;
}
header :is(.connecting, .waiting) {
  color: #f9cb65;
}
header :is(.missing, .key, .quota) {
  color: #ff8186;
}
dl {
  margin: 36px 0;
}
dl div {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 18px 0;
  border-bottom: 1px solid #27272f;
}
dt {
  color: #a4acbf;
}
dd {
  min-width: 0;
  font-weight: 700;
  overflow-wrap: anywhere;
}
section footer {
  display: flex;
  gap: 12px;
}
section footer button.btn {
  flex: 1;
  height: 46px;
  padding: 0 12px;
}
.hint {
  margin-bottom: 24px;
}
section footer {
  margin-top: auto;
}
.shared {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}
.shared a {
  min-width: 210px;
  text-align: center;
}
@media (max-width: 1200px) {
  .sources {
    grid-template-columns: minmax(0, 1fr);
  }
  .sources section {
    min-height: 0;
    padding: 24px 20px;
  }
}
</style>
