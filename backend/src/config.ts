import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export function getConfig(env: NodeJS.ProcessEnv) {
  function required(key: string) {
    const value = env[key];
    if (!value?.trim()) throw new Error('Brak konfiguracji: ' + key);
    return value;
  }

  const host = required('DB_SERV');
  if (!/^[\w.-]+(:\d{1,5})?$/.test(host)) throw new Error('Niepoprawny DB_SERV');
  const port = Number(env.PORT ?? 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Niepoprawny PORT');

  const admin = { login: required('ADMIN_LOGIN'), password: required('ADMIN_PASS') };
  const production = env.NODE_ENV === 'production';
  if (production && (admin.password.length < 12 || admin.password === admin.login)) {
    throw new Error('ADMIN_PASS musi mieć co najmniej 12 znaków i różnić się od loginu');
  }

  return {
    port,
    uri: 'mongodb://' + host,
    secureCookies: production,
    options: {
      dbName: required('DB_NAME'),
      authSource: required('DB_NAME'),
      user: required('DB_USER'),
      pass: required('DB_PASS'),
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    },
    // Optional. Without it only the YouTube chat stays off.
    youtubeKey: env.YOUTUBE_API_KEY?.trim() ?? '',
    admin,
    // Set by the bundle, which serves the page and the API from one process.
    site: env.SITE_DIR,
  };
}

export function loadConfig() {
  let file = {};
  try {
    file = parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
  return getConfig({ ...file, ...process.env });
}
