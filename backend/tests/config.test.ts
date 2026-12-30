import { expect, it } from 'vitest';
import { getConfig } from '../src/config.js';

it('it should validate configuration and keep credentials out of the URI', () => {
  const env = { DB_SERV: 'localhost:27017', DB_USER: 'demo', DB_NAME: 'pzw' };

  expect(() => getConfig(env)).toThrow('DB_PASS');

  const config = getConfig({ ...env, DB_PASS: 'x@#/?' });
  expect(config.uri).toBe('mongodb://localhost:27017');
  expect(config.options.authSource).toBe('pzw');
  expect(config.options.pass).toBe('x@#/?');

  expect(() => getConfig({ ...env, DB_PASS: 'test', PORT: '0' })).toThrow('PORT');
});
