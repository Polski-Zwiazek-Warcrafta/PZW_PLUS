import mongoose from 'mongoose';
import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { ownerId } from './modules/auth/router.js';
import { resumeChat } from './modules/integrations/router.js';
import { chat } from './modules/integrations/twitch.js';
import { handleCommand } from './modules/lobby/chat.js';

const { uri, options, port, admin, secureCookies } = loadConfig();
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
  server.close();
  await mongoose.disconnect();
}

chat.onCommand(handleCommand);

server.listen(port, '127.0.0.1', () => {
  console.log('PZW API: http://127.0.0.1:' + port);
  void connect();
});

process.on('SIGINT', stop);
process.on('SIGTERM', stop);
