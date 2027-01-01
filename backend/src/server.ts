import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { closeLive } from './live.js';
import { ownerId } from './modules/auth/router.js';
import { resumeChat } from './modules/integrations/router.js';
import { chat } from './modules/integrations/twitch.js';
import { youtubeChat } from './modules/integrations/youtube.js';
import { handleCommand } from './modules/lobby/chat.js';
import { signupsSince } from './modules/lobby/state.js';

const { uri, options, port, admin, secureCookies, youtubeKey } = loadConfig();
const server = createApp(() => mongoose.connection.readyState === 1, admin, secureCookies);
let stopping = false;
let retry: NodeJS.Timeout | undefined;

async function connect() {
  try {
    await mongoose.connect(uri, options);
    console.log('MongoDB: połączono');
    await resumeChat(ownerId);
  } catch (error) {
    if (stopping) return;
    const code = (error as { code?: number }).code;
    console.warn(code === 18 ? 'MongoDB: błąd uwierzytelnienia' : 'MongoDB: brak połączenia');
    retry = setTimeout(connect, 30000);
  }
}

async function stop() {
  if (stopping) return;
  stopping = true;
  clearTimeout(retry);
  chat.disconnect();
  youtubeChat.disconnect();
  server.close();
  closeLive();
  await mongoose.disconnect();
}

youtubeChat.setup({ key: youtubeKey, openedSince: signupsSince });

for (const source of [chat, youtubeChat]) source.onCommand(handleCommand);

server.listen(port, '127.0.0.1', () => {
  console.log('PZW API: http://127.0.0.1:' + port);
  void connect();
});

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
