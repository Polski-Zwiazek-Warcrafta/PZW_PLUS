import { expect, it } from 'vitest';
import { getConfig } from '../src/config.js';

it('it should validate configuration and keep credentials out of the URI', () => {
  const env = {
    DB_SERV: 'localhost:27017',
    DB_USER: 'demo',
    DB_NAME: 'pzw',
    ADMIN_LOGIN: 'admin',
    ADMIN_PASS: 'example',
  };

  expect(() => getConfig(env)).toThrow('DB_PASS');

  const config = getConfig({ ...env, DB_PASS: 'x@#/?' });

  expect(() => getConfig({ ...env, DB_PASS: 'demo', ADMIN_PASS: '' })).toThrow('ADMIN_PASS');

  expect(() => getConfig({ ...env, DB_PASS: 'demo', ADMIN_LOGIN: '' })).toThrow('ADMIN_LOGIN');

  expect(config.youtubeKey).toBe('');
  expect(getConfig({ ...env, DB_PASS: 'x', YOUTUBE_API_KEY: ' k ' }).youtubeKey).toBe('k');
  expect(config.uri).toBe('mongodb://localhost:27017');
  expect(config.options.authSource).toBe('pzw');
  expect(config.options.pass).toBe('x@#/?');

  expect(() => getConfig({ ...env, DB_PASS: 'test', PORT: '0' })).toThrow('PORT');
});

it('it should refuse a short password or one equal to the login in production', () => {
  const env = {
    NODE_ENV: 'production',
    DB_SERV: 'localhost',
    DB_USER: 'demo',
    DB_PASS: 'demo',
    DB_NAME: 'pzw',
    ADMIN_LOGIN: 'streamer-league',
  };

  expect(() => getConfig({ ...env, ADMIN_PASS: 'x'.repeat(11) })).toThrow('12 znaków');

  expect(() => getConfig({ ...env, ADMIN_PASS: env.ADMIN_LOGIN })).toThrow('12 znaków');

  expect(getConfig({ ...env, ADMIN_PASS: 'x'.repeat(12) }).secureCookies).toBe(true);
});
